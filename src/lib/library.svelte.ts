// Reactive view of the stored library. Screens read it and call its methods.

import * as store from "./db.ts";
import type { Album, Database, Original, Photo } from "./db.ts";
import { formatDate, plural } from "./format.ts";
import { readImage } from "./images.ts";
import {
  byDeadline,
  DEFAULT_QUICK_DURATION,
  isExpired,
  needsReminder,
} from "./retention.ts";
import type { PhotoList } from "./router.svelte.ts";
import { matches } from "./search.ts";
import { keepThumbs } from "./thumbs.ts";
import { toast } from "./toast.svelte.ts";

const PURGE_INTERVAL = 30_000;

type Status = "opening" | "blocked" | "ready" | "unavailable";

function isFull(error: unknown): boolean {
  return error instanceof DOMException && error.name === "QuotaExceededError";
}

function explain(error: unknown): string {
  if (isFull(error)) {
    return "Le stockage est plein\u00a0: la modification n’a pas été enregistrée.";
  }
  if (error instanceof store.MissingItemError) {
    return "Cette photo ou cet album n’existe plus.";
  }
  return "L’opération a échoué. Réessaie.";
}

class Library {
  status = $state<Status>("opening");
  now = $state(Date.now());
  quickDuration = $state(DEFAULT_QUICK_DURATION);
  /** Decided at startup only: emptying the library must not bring it back. */
  needsIntro = $state(false);
  #storedPhotos = $state.raw<Photo[]>([]);
  #storedAlbums = $state.raw<Album[]>([]);
  #db: Database | undefined;

  /** Next to expire first. */
  albums = $derived(
    this.#storedAlbums
      .filter((album) => !isExpired(album.expiresAt, this.now))
      .sort((a, b) => a.expiresAt - b.expiresAt || a.createdAt - b.createdAt),
  );
  #albumsById = $derived(new Map(this.albums.map((a) => [a.id, a])));
  /** Newest first. Filtered here too, so that a late purge never shows an expired photo. */
  photos = $derived(
    this.#storedPhotos
      .filter((photo) => !isExpired(this.deadline(photo), this.now))
      .sort((a, b) => b.addedAt - a.addedAt),
  );

  /** The albums close to their deadline that hold something to export. */
  reminders = $derived.by(() => {
    const filled = new Set(this.photos.map((photo) => photo.albumId));
    return this.albums.filter(
      ({ id, expiresAt }) =>
        filled.has(id) && needsReminder(expiresAt, this.now),
    );
  });

  album(id: string | null): Album | undefined {
    return id === null ? undefined : this.#albumsById.get(id);
  }

  photo(id: string): Photo | undefined {
    return this.photos.find((photo) => photo.id === id);
  }

  /** The album's deadline for an album photo; 0 when the album is gone. */
  deadline(photo: Photo): number {
    return photo.expiresAt ?? this.album(photo.albumId)?.expiresAt ?? 0;
  }

  /** The photos of a list, in display order. */
  list(list: PhotoList): Photo[] {
    if (list.kind === "quick") {
      return this.photos.filter((photo) => !photo.albumId).sort(byDeadline);
    }
    if (list.kind === "album") {
      return this.photos
        .filter((photo) => photo.albumId === list.id)
        .sort((a, b) => a.takenAt - b.takenAt || a.addedAt - b.addedAt);
    }
    if (!list.query.trim()) return [];
    return this.photos.filter((photo) =>
      matches(list.query, [
        photo.note,
        this.album(photo.albumId)?.name ?? "",
        formatDate(photo.takenAt),
      ]),
    );
  }

  /** Opens the storage and keeps the library up to date. Called once. */
  start(): void {
    void this.#open();
    setInterval(() => {
      if (document.visibilityState === "visible") void this.#sync();
    }, PURGE_INTERVAL);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void this.#sync(true);
    });
  }

  async #open(): Promise<void> {
    try {
      this.#db = await store.openLibrary({
        onBlocked: () => (this.status = "blocked"),
        // WebKit can close the connection of an app left in the background.
        onTerminated: () => void this.#open(),
      });
      this.now = Date.now();
      await store.purge(this.#db, this.now);
      this.quickDuration =
        (await store.readSetting(this.#db, "quickDuration")) ??
        DEFAULT_QUICK_DURATION;
      const introSeen = await store.readSetting(this.#db, "introSeen");
      await this.#refresh();
      if (this.status !== "ready") {
        this.needsIntro =
          !introSeen && !this.photos.length && !this.albums.length;
      }
      this.status = "ready";
    } catch {
      this.status = "unavailable";
      return;
    }
    // The answer is not shown: the user cannot act on it. Help states the risk.
    void navigator.storage?.persist?.().catch(() => false);
  }

  get #database(): Database {
    if (!this.#db) throw new Error("Storage is not open");
    return this.#db;
  }

  async #refresh(): Promise<void> {
    const { photos, albums } = await store.readLibrary(
      this.#database,
      Date.now(),
    );
    // Reusing the known thumbnails avoids decoding every image again.
    const known = new Map(this.#storedPhotos.map((p) => [p.id, p.thumb]));
    this.#storedPhotos = photos.map((photo) => ({
      ...photo,
      thumb: known.get(photo.id) ?? photo.thumb,
    }));
    this.#storedAlbums = albums;
    keepThumbs(this.#storedPhotos.map(({ thumb }) => thumb));
  }

  /** Purges when something has expired, or in any case when `force` is set. */
  async #sync(force = false): Promise<void> {
    this.now = Date.now();
    if (this.status !== "ready") return;
    const expired =
      this.#storedPhotos.length > this.photos.length ||
      this.#storedAlbums.length > this.albums.length;
    if (!expired && !force) return;
    try {
      await store.purge(this.#database, this.now);
      await this.#refresh();
    } catch {
      // Expired items stay hidden and the next pass tries again.
    }
  }

  /** Runs a change. On failure, explains it and returns false. */
  async #change(action: (db: Database) => Promise<void>): Promise<boolean> {
    let done = true;
    try {
      await action(this.#database);
    } catch (error) {
      toast.show(explain(error));
      done = false;
    }
    this.now = Date.now();
    await this.#refresh().catch(() => {});
    return done;
  }

  /**
   * Adds the files one by one and returns the ids of the saved photos. Failures
   * are always reported, successes only when `report` is set. `onprogress`
   * receives the number of files handled so far.
   */
  async add(
    files: File[],
    albumId: string | null,
    report = false,
    onprogress?: (done: number) => void,
  ): Promise<string[]> {
    const added: string[] = [];
    let reason = "";
    for (const [index, file] of files.entries()) {
      onprogress?.(index);
      try {
        const id = crypto.randomUUID();
        const now = Date.now();
        const { thumb, takenAt, ...original } = await readImage(file, now);
        await store.savePhoto(
          this.#database,
          {
            id,
            albumId,
            addedAt: now,
            takenAt,
            expiresAt: albumId ? null : now + this.quickDuration,
            note: "",
            thumb,
          },
          original,
        );
        added.push(id);
      } catch (error) {
        if (isFull(error)) {
          reason = "Le stockage est plein. ";
          break; // the next ones would fail too
        }
        if (error instanceof store.MissingItemError) {
          reason = "Cet album n’existe plus. ";
          break;
        }
      }
    }
    const failed = files.length - added.length;
    const message: string[] = [];
    if (added.length && report) {
      const count = plural(added.length, "photo ajoutée", "photos ajoutées");
      message.push(`${count}.`);
    }
    if (failed) {
      const count = plural(failed, "photo n’a", "photos n’ont");
      message.push(
        `${reason}${count} pas pu être ajoutée${failed > 1 ? "s" : ""}.`,
      );
    }
    if (message.length) toast.show(message.join(" "));
    this.now = Date.now();
    await this.#refresh().catch(() => {});
    return added;
  }

  original(photoId: string): Promise<Original> {
    return store.readOriginal(this.#database, photoId, Date.now());
  }

  setNote(id: string, note: string) {
    return this.#change((db) => store.setNote(db, id, note.trim()));
  }

  setPhotoDuration(id: string, duration: number) {
    return this.#change((db) =>
      store.setQuickDuration(db, id, duration, Date.now()),
    );
  }

  /** `albumId` null moves the photo back to the quick photos. */
  movePhoto(id: string, albumId: string | null) {
    return this.#change((db) =>
      albumId
        ? store.moveToAlbum(db, id, albumId)
        : store.moveToQuickPhotos(db, id, Date.now(), this.quickDuration),
    );
  }

  deletePhoto(id: string) {
    return this.#change((db) => store.deletePhoto(db, id));
  }

  /** Returns the id of the new album, or null on failure. */
  async createAlbum(name: string, duration: number): Promise<string | null> {
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    const album = { id, name, createdAt, expiresAt: createdAt + duration };
    const done = await this.#change((db) => store.createAlbum(db, album));
    return done ? id : null;
  }

  updateAlbum(album: Album, name: string, duration: number) {
    const expiresAt = album.createdAt + duration;
    return this.#change((db) =>
      store.updateAlbum(db, album.id, { name, expiresAt }),
    );
  }

  deleteAlbum(id: string) {
    return this.#change((db) => store.deleteAlbum(db, id));
  }

  async completeIntro(): Promise<void> {
    this.needsIntro = false;
    // On failure the introduction only shows once more, so nothing is reported.
    await store.writeSetting(this.#database, "introSeen", true).catch(() => {});
  }

  async setQuickDuration(duration: number): Promise<boolean> {
    const previous = this.quickDuration;
    // Before the write, so that the selection does not flicker.
    this.quickDuration = duration;
    const done = await this.#change((db) =>
      store.writeSetting(db, "quickDuration", duration),
    );
    if (!done) this.quickDuration = previous;
    return done;
  }
}

export const library = new Library();
