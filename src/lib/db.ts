// The only module that touches IndexedDB.

import {
  openDB,
  type DBSchema,
  type IDBPDatabase,
  type IDBPTransaction,
  type StoreNames,
} from "idb";
import { isExpired, placeInAlbum, placeInQuickPhotos } from "./retention.ts";

export interface Photo {
  id: string;
  /** Null for a quick photo. */
  albumId: string | null;
  addedAt: number;
  takenAt: number;
  /** Null for an album photo, whose deadline is read from its album. */
  expiresAt: number | null;
  note: string;
  /** JPEG bytes. */
  thumb: ArrayBuffer;
}

// Bytes rather than Blobs, which some WebKit profiles cannot store.
export interface Original {
  photoId: string;
  bytes: ArrayBuffer;
  type: string;
  name: string;
}

export interface Album {
  id: string;
  name: string;
  createdAt: number;
  expiresAt: number;
}

export interface Settings {
  quickDuration: number;
  /** The introduction was completed. */
  introSeen: boolean;
}

interface Schema extends DBSchema {
  photos: { key: string; value: Photo; indexes: { albumId: string } };
  originals: { key: string; value: Original };
  albums: { key: string; value: Album };
  settings: { key: string; value: Settings[keyof Settings] };
}

export type Database = IDBPDatabase<Schema>;
type Store = StoreNames<Schema>;

/** The photo or album expired or was deleted before the operation. */
export class MissingItemError extends Error {
  override name = "MissingItemError";
}

/**
 * Opens the library and erases the one of Lumos 1. `onBlocked` is called when
 * another tab keeps the old version open: opening resumes once it is closed.
 * `onTerminated` is called when the browser closes the connection by itself.
 */
export function openLibrary({
  onBlocked = () => {},
  onTerminated = () => {},
}: {
  onBlocked?: () => void;
  onTerminated?: () => void;
} = {}): Promise<Database> {
  return openDB<Schema>("lumos", 2, {
    upgrade(db) {
      for (const name of [...db.objectStoreNames]) db.deleteObjectStore(name);
      const photos = db.createObjectStore("photos", { keyPath: "id" });
      photos.createIndex("albumId", "albumId");
      db.createObjectStore("originals", { keyPath: "photoId" });
      db.createObjectStore("albums", { keyPath: "id" });
      db.createObjectStore("settings");
    },
    blocked: onBlocked,
    terminated: onTerminated,
    // Lets a future version upgrade from another tab.
    blocking: (_current, _blocked, event) =>
      (event.target as IDBDatabase).close(),
  });
}

type WriteTransaction = IDBPTransaction<Schema, Store[], "readwrite">;

/** Runs `work` in one transaction that applies entirely or not at all. */
async function write<Result>(
  db: Database,
  stores: Store[],
  work: (tx: WriteTransaction) => Promise<Result>,
): Promise<Result> {
  const tx = db.transaction(stores, "readwrite");
  // Observed right away: it can reject while `work` is still running.
  const done = tx.done.then(
    () => null,
    (error: unknown) => ({ error }),
  );
  let result: Result;
  try {
    result = await work(tx);
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // Already aborted by the browser.
    }
    await done;
    // When the browser aborted, tx.error holds the cause, such as a full disk.
    throw tx.error ?? error;
  }
  const failure = await done;
  if (failure) throw tx.error ?? failure.error;
  return result;
}

async function requirePhoto(tx: WriteTransaction, id: string): Promise<Photo> {
  const photo = await tx.objectStore("photos").get(id);
  if (!photo) throw new MissingItemError("photo");
  return photo;
}

async function requireAlbum(tx: WriteTransaction, id: string): Promise<Album> {
  const album = await tx.objectStore("albums").get(id);
  if (!album) throw new MissingItemError("album");
  return album;
}

async function removePhoto(tx: WriteTransaction, id: string): Promise<void> {
  await tx.objectStore("photos").delete(id);
  await tx.objectStore("originals").delete(id);
}

async function removeAlbum(tx: WriteTransaction, id: string): Promise<void> {
  const ids = await tx.objectStore("photos").index("albumId").getAllKeys(id);
  for (const photoId of ids) await removePhoto(tx, photoId);
  await tx.objectStore("albums").delete(id);
}

/** Everything that has not expired at `now`, in no particular order. */
export async function readLibrary(
  db: Database,
  now: number,
): Promise<{ photos: Photo[]; albums: Album[] }> {
  const tx = db.transaction(["photos", "albums"]);
  const [allPhotos, allAlbums] = await Promise.all([
    tx.objectStore("photos").getAll(),
    tx.objectStore("albums").getAll(),
  ]);
  const albums = allAlbums.filter((album) => !isExpired(album.expiresAt, now));
  const deadlines = new Map(albums.map((album) => [album.id, album.expiresAt]));
  const photos = allPhotos.filter((photo) => {
    const deadline = photo.albumId
      ? deadlines.get(photo.albumId)
      : photo.expiresAt;
    return deadline != null && !isExpired(deadline, now);
  });
  return { photos, albums };
}

/** Throws MissingItemError when the photo is gone or expired at `now`. */
export async function readOriginal(
  db: Database,
  photoId: string,
  now: number,
): Promise<Original> {
  const tx = db.transaction(["photos", "originals", "albums"]);
  const photo = await tx.objectStore("photos").get(photoId);
  const deadline = photo?.albumId
    ? (await tx.objectStore("albums").get(photo.albumId))?.expiresAt
    : photo?.expiresAt;
  const original = await tx.objectStore("originals").get(photoId);
  if (!original || deadline == null || isExpired(deadline, now)) {
    throw new MissingItemError("photo");
  }
  return original;
}

export function savePhoto(
  db: Database,
  photo: Photo,
  original: Omit<Original, "photoId">,
): Promise<void> {
  return write(db, ["photos", "originals", "albums"], async (tx) => {
    // The album may have been deleted while the camera was in front.
    if (photo.albumId) await requireAlbum(tx, photo.albumId);
    await tx.objectStore("photos").add(photo);
    await tx.objectStore("originals").add({ ...original, photoId: photo.id });
  });
}

export function setNote(db: Database, id: string, note: string): Promise<void> {
  return write(db, ["photos"], async (tx) => {
    const photo = await requirePhoto(tx, id);
    await tx.objectStore("photos").put({ ...photo, note });
  });
}

/**
 * Changes the duration of a quick photo, counted from its addition. Rejects a
 * duration already elapsed at `now`: it would delete the photo at once.
 */
export function setQuickDuration(
  db: Database,
  id: string,
  duration: number,
  now: number,
): Promise<void> {
  return write(db, ["photos"], async (tx) => {
    const photo = await requirePhoto(tx, id);
    if (photo.albumId) throw new Error("An album photo follows its album");
    const expiresAt = photo.addedAt + duration;
    if (isExpired(expiresAt, now)) throw new Error("Duration already elapsed");
    await tx.objectStore("photos").put({ ...photo, expiresAt });
  });
}

export function moveToAlbum(
  db: Database,
  id: string,
  albumId: string,
): Promise<void> {
  return write(db, ["photos", "albums"], async (tx) => {
    const photo = await requirePhoto(tx, id);
    await requireAlbum(tx, albumId);
    const placement = placeInAlbum(albumId, photo.addedAt);
    await tx.objectStore("photos").put({ ...photo, ...placement });
  });
}

export function moveToQuickPhotos(
  db: Database,
  id: string,
  now: number,
  duration: number,
): Promise<void> {
  return write(db, ["photos"], async (tx) => {
    const photo = await requirePhoto(tx, id);
    const placement = placeInQuickPhotos(now, duration);
    await tx.objectStore("photos").put({ ...photo, ...placement });
  });
}

export function deletePhoto(db: Database, id: string): Promise<void> {
  return write(db, ["photos", "originals"], (tx) => removePhoto(tx, id));
}

export function createAlbum(db: Database, album: Album): Promise<void> {
  return write(db, ["albums"], async (tx) => {
    await tx.objectStore("albums").add(album);
  });
}

export function updateAlbum(
  db: Database,
  id: string,
  change: Partial<Pick<Album, "name" | "expiresAt">>,
): Promise<void> {
  return write(db, ["albums"], async (tx) => {
    const album = await requireAlbum(tx, id);
    await tx.objectStore("albums").put({ ...album, ...change });
  });
}

/** Deletes the album with its photos and their originals. */
export function deleteAlbum(db: Database, id: string): Promise<void> {
  return write(db, ["photos", "originals", "albums"], (tx) =>
    removeAlbum(tx, id),
  );
}

/** Permanently deletes everything that has expired at `now`. */
export function purge(db: Database, now: number): Promise<void> {
  return write(db, ["photos", "originals", "albums"], async (tx) => {
    for (const album of await tx.objectStore("albums").getAll()) {
      if (isExpired(album.expiresAt, now)) await removeAlbum(tx, album.id);
    }
    for (const photo of await tx.objectStore("photos").getAll()) {
      if (photo.expiresAt !== null && isExpired(photo.expiresAt, now)) {
        await removePhoto(tx, photo.id);
      }
    }
  });
}

export async function readSetting<Name extends keyof Settings>(
  db: Database,
  name: Name,
): Promise<Settings[Name] | undefined> {
  // The store does not know which type goes with which name.
  return (await db.get("settings", name)) as Settings[Name] | undefined;
}

export async function writeSetting<Name extends keyof Settings>(
  db: Database,
  name: Name,
  value: Settings[Name],
): Promise<void> {
  await db.put("settings", value, name);
}
