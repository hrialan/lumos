import type { Album, Photo } from "../domain/records.ts";
import {
  addedDeadline,
  isExpired,
  MAX_DAYS,
  photoDeadline,
} from "../domain/retention.ts";

interface Original {
  bytes: ArrayBuffer;
  type: string;
}

interface StoreValues {
  albums: Album;
  photos: Photo;
  originals: Original;
  preferences: number;
}

type StoreName = keyof StoreValues;
type PhotoWriteResult = "saved" | "stale";
type StoreKey<K extends StoreName> = K extends "preferences" ? "days" : string;
type PhotoChanges = Partial<
  Pick<Photo, "title" | "place" | "note" | "album" | "expires">
>;

const libraryStores = ["photos", "originals", "albums"] as const;
let database: IDBDatabase | undefined;

export function openDB() {
  return new Promise<boolean>((resolve, reject) => {
    const request = indexedDB.open("lumos", 1);
    let firstVisit = false;
    request.onupgradeneeded = (event) => {
      firstVisit = event.oldVersion === 0;
      for (const name of [...libraryStores, "preferences"]) {
        request.result.createObjectStore(name);
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const connection = request.result;
      database = connection;
      connection.onversionchange = () => {
        if (database === connection) database = undefined;
        connection.close();
      };
      resolve(firstVisit);
    };
  });
}

interface Transaction<T> {
  store: (name: StoreName) => IDBObjectStore;
  observe: <Value>(
    request: IDBRequest<Value>,
    onSuccess: (value: Value) => void,
  ) => void;
  result: (value: T) => void;
  abort: (cause: unknown) => void;
}

function transact<T>(
  names: readonly StoreName[],
  mode: IDBTransactionMode,
  initial: T,
  run: (scope: Transaction<T>) => void,
) {
  return new Promise<T>((resolve, reject) => {
    if (!database)
      throw new DOMException("Library is closed", "InvalidStateError");
    const transaction = database.transaction(names, mode);
    let value = initial;
    let cause: unknown;
    transaction.oncomplete = () => resolve(value);
    transaction.onabort = () =>
      reject(
        cause ??
          transaction.error ??
          new DOMException("Library transaction aborted", "AbortError"),
      );
    const abort = (error: unknown) => {
      cause = error;
      transaction.abort();
    };
    const observe: Transaction<T>["observe"] = (request, onSuccess) => {
      request.onsuccess = () => {
        try {
          onSuccess(request.result);
        } catch (error) {
          abort(error);
        }
      };
    };
    try {
      run({
        store: (name) => transaction.objectStore(name),
        observe,
        result: (result) => {
          value = result;
        },
        abort,
      });
    } catch (error) {
      abort(error);
    }
  });
}

export function read<K extends StoreName>(name: K, id: StoreKey<K>) {
  return transact<StoreValues[K] | undefined>(
    [name],
    "readonly",
    undefined,
    ({ store, observe, result }) => {
      observe(store(name).get(id), (value) =>
        result(value as StoreValues[K] | undefined),
      );
    },
  );
}

export function put<K extends "albums" | "preferences">(
  name: K,
  id: StoreKey<K>,
  value: StoreValues[K],
) {
  return transact([name], "readwrite", undefined, ({ store }) => {
    store(name).put(value, id);
  });
}

function writePhoto(
  photo: Photo,
  { store, observe }: Pick<Transaction<unknown>, "store" | "observe">,
  outcome: (result: PhotoWriteResult) => void,
) {
  const photos = store("photos");
  if (!photo.album) {
    if (isExpired(photo.expires, Date.now())) {
      outcome("stale");
      return;
    }
    photos.put(photo, photo.id);
    outcome("saved");
    return;
  }
  // The canonical album can change while a draft or camera session is open.
  observe(store("albums").get(photo.album.id), (value) => {
    const album = value as Album | undefined;
    const expires = photoDeadline(photo, album);
    if (!album || isExpired(expires, Date.now())) {
      outcome("stale");
      return;
    }
    photos.put({ ...photo, album, expires }, photo.id);
    outcome("saved");
  });
}

export function changeAlbumExpiry(id: string, expires: number) {
  return transact(
    libraryStores,
    "readwrite",
    undefined,
    ({ store, observe, abort }) => {
      const albums = store("albums");
      observe(albums.get(id), (value) => {
        const previous = value as Album | undefined;
        const now = Date.now();
        if (
          !previous ||
          isExpired(previous.expires, now) ||
          isExpired(expires, now) ||
          expires > addedDeadline(previous.created, MAX_DAYS)
        ) {
          abort(
            new DOMException(
              "Album deadline is unavailable",
              "InvalidStateError",
            ),
          );
          return;
        }
        const album = { ...previous, expires };
        albums.put(album, id);
        const photos = store("photos");
        const originals = store("originals");
        observe(photos.getAll(), (records: Photo[]) => {
          for (const photo of records) {
            if (photo.album?.id !== id) continue;
            if (isExpired(photo.expires, now))
              remove(photos, originals, photo.id);
            else
              photos.put(
                { ...photo, album, expires: photoDeadline(photo, album) },
                photo.id,
              );
          }
        });
      });
    },
  );
}

export async function savePhoto(photo: Photo<Blob>, file: Blob) {
  // Store ArrayBuffers for WebKit profiles that cannot serialize Blob values.
  const [bytes, thumb] = await Promise.all([
    file.arrayBuffer(),
    photo.thumb.arrayBuffer(),
  ]);
  return transact(libraryStores, "readwrite", undefined, (scope) => {
    scope.store("originals").add({ bytes, type: file.type }, photo.id);
    writePhoto({ ...photo, thumb }, scope, (outcome) => {
      if (outcome === "stale") {
        scope.abort(
          new DOMException(
            "Photo or album is no longer available",
            "InvalidStateError",
          ),
        );
      }
    });
  });
}

export function patchPhoto(id: string, changes: PhotoChanges) {
  return transact<PhotoWriteResult>(
    libraryStores,
    "readwrite",
    "stale",
    (scope) => {
      scope.observe(scope.store("photos").get(id), (value) => {
        const photo = value as Photo | undefined;
        if (!photo || isExpired(photo.expires, Date.now())) return;
        writePhoto({ ...photo, ...changes }, scope, scope.result);
      });
    },
  );
}

function remove(photos: IDBObjectStore, originals: IDBObjectStore, id: string) {
  photos.delete(id);
  originals.delete(id);
}

export function deleteItem(id: string, isAlbum = false) {
  return transact(
    libraryStores,
    "readwrite",
    undefined,
    ({ store, observe }) => {
      const photos = store("photos");
      const originals = store("originals");
      if (!isAlbum) {
        remove(photos, originals, id);
        return;
      }
      store("albums").delete(id);
      observe(photos.getAll(), (records: Photo[]) => {
        for (const photo of records) {
          if (photo.album?.id === id) remove(photos, originals, photo.id);
        }
      });
    },
  );
}

interface LibrarySnapshot {
  live: Photo<Blob>[];
  groups: Album[];
}

export function snapshot() {
  return transact<LibrarySnapshot>(
    libraryStores,
    "readwrite",
    { live: [], groups: [] },
    ({ store, observe, result }) => {
      const photos = store("photos");
      const originals = store("originals");
      const albums = store("albums");
      const allPhotos = photos.getAll();
      observe(albums.getAll(), (records: Album[]) => {
        const now = Date.now();
        const live: Photo<Blob>[] = [];
        const expiredMemberships = new Set<string>();
        const expiredAlbums = new Set(
          records
            .filter((album) => isExpired(album.expires, now))
            .map(({ id }) => id),
        );
        for (const photo of allPhotos.result as Photo[]) {
          const albumId = photo.album?.id;
          if (
            isExpired(photo.expires, now) ||
            (albumId && expiredAlbums.has(albumId))
          ) {
            remove(photos, originals, photo.id);
            if (albumId) expiredMemberships.add(albumId);
          } else {
            live.push({
              ...photo,
              thumb: new Blob([photo.thumb], { type: "image/jpeg" }),
            });
          }
        }

        const used = new Set(live.map((photo) => photo.album?.id));
        const groups = records.filter((album) => {
          const retain =
            album.expires === undefined
              ? used.has(album.id) ||
                (!expiredMemberships.has(album.id) &&
                  !isExpired(addedDeadline(album.created, MAX_DAYS), now))
              : !isExpired(album.expires, now);
          if (!retain) albums.delete(album.id);
          return retain;
        });
        result({ live, groups });
      });
    },
  );
}
