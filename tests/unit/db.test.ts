import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { beforeEach, describe, expect, test, vi } from "vitest";
import * as store from "../../src/lib/db.ts";
import { DAY } from "../../src/lib/retention.ts";

const now = Date.UTC(2026, 11, 25, 12);
let db: store.Database;

beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  db = await store.openLibrary();
});

const original = (id: string) => ({
  bytes: new TextEncoder().encode(id).buffer,
  type: "image/jpeg",
  name: `${id}.jpg`,
});

function photo(id: string, change: Partial<store.Photo> = {}): store.Photo {
  return {
    id,
    albumId: null,
    addedAt: now,
    takenAt: now,
    expiresAt: now + 3 * DAY,
    note: "",
    thumb: new ArrayBuffer(4),
    ...change,
  };
}

const album = (id: string, expiresAt = now + 90 * DAY): store.Album => ({
  id,
  name: id,
  createdAt: now,
  expiresAt,
});

const save = (value: store.Photo) =>
  store.savePhoto(db, value, original(value.id));
const inAlbum = (id: string, albumId: string) =>
  save(photo(id, { albumId, expiresAt: null }));

async function stored() {
  return {
    photos: await db.getAllKeys("photos"),
    originals: await db.getAllKeys("originals"),
    albums: await db.getAllKeys("albums"),
  };
}
async function visible(at: number) {
  const { photos, albums } = await store.readLibrary(db, at);
  return {
    photos: photos.map(({ id }) => id),
    albums: albums.map(({ id }) => id),
  };
}

describe("saving", () => {
  test("stores the photo with its original", async () => {
    await save(photo("a"));
    expect(await visible(now)).toEqual({ photos: ["a"], albums: [] });
    const { bytes, name } = await store.readOriginal(db, "a", now);
    expect(new TextDecoder().decode(bytes)).toBe("a");
    expect(name).toBe("a.jpg");
  });

  test("keeps nothing when the original cannot be stored", async () => {
    const broken = { ...original("a"), bytes: (() => {}) as never };
    await expect(store.savePhoto(db, photo("a"), broken)).rejects.toThrow();
    expect(await stored()).toEqual({ photos: [], originals: [], albums: [] });
  });

  test("reports the cause when the browser aborts for lack of space", async () => {
    const full = new DOMException("full", "QuotaExceededError");
    const add = vi
      .spyOn(IDBObjectStore.prototype, "add")
      .mockImplementation(() => {
        throw full;
      });
    await expect(save(photo("a"))).rejects.toBe(full);
    add.mockRestore();
    expect(await stored()).toEqual({ photos: [], originals: [], albums: [] });
  });

  test("refuses a photo whose album is gone", async () => {
    await expect(inAlbum("a", "gone")).rejects.toThrow(store.MissingItemError);
    expect((await stored()).originals).toEqual([]);
  });
});

test("deleting an album deletes its photos and nothing else", async () => {
  await store.createAlbum(db, album("flat"));
  await store.createAlbum(db, album("car"));
  await inAlbum("f1", "flat");
  await inAlbum("f2", "flat");
  await inAlbum("c1", "car");
  await save(photo("quick"));
  await store.deleteAlbum(db, "flat");
  expect(await stored()).toEqual({
    photos: ["c1", "quick"],
    originals: ["c1", "quick"],
    albums: ["car"],
  });
});

test("photos follow the new duration of their album", async () => {
  await store.createAlbum(db, album("flat", now + 90 * DAY));
  await inAlbum("a", "flat");
  await store.updateAlbum(db, "flat", { expiresAt: now + 180 * DAY });
  await store.purge(db, now + 180 * DAY - 1);
  expect((await visible(now + 180 * DAY - 1)).photos).toEqual(["a"]);
  await store.purge(db, now + 180 * DAY);
  expect(await stored()).toEqual({ photos: [], originals: [], albums: [] });
});

describe("expiry", () => {
  test("expired items are hidden before any purge", async () => {
    await store.createAlbum(db, album("flat", now + DAY));
    await inAlbum("a", "flat");
    await save(photo("quick", { expiresAt: now + DAY }));
    expect(await visible(now + DAY)).toEqual({ photos: [], albums: [] });
    for (const id of ["a", "quick"]) {
      await expect(store.readOriginal(db, id, now + DAY)).rejects.toThrow(
        store.MissingItemError,
      );
    }
  });

  test("the purge deletes expired originals and keeps the rest", async () => {
    await save(photo("old", { expiresAt: now }));
    await save(photo("kept", { expiresAt: now + 1 }));
    await store.purge(db, now);
    expect(await stored()).toEqual({
      photos: ["kept"],
      originals: ["kept"],
      albums: [],
    });
  });
});

test("moving a photo changes what decides its deadline", async () => {
  await store.createAlbum(db, album("flat"));
  await save(photo("a"));
  await store.moveToAlbum(db, "a", "flat");
  expect(await db.get("photos", "a")).toMatchObject({
    albumId: "flat",
    expiresAt: null,
  });
  await store.moveToQuickPhotos(db, "a", now + 50 * DAY, 3 * DAY);
  expect(await db.get("photos", "a")).toMatchObject({
    albumId: null,
    takenAt: now,
    expiresAt: now + 53 * DAY,
  });
});

test("a quick photo duration counts from its addition", async () => {
  await save(photo("a", { addedAt: now - 2 * DAY }));
  await store.setQuickDuration(db, "a", 7 * DAY, now);
  expect((await db.get("photos", "a"))?.expiresAt).toBe(now + 5 * DAY);
});

test("an elapsed duration is refused and changes nothing", async () => {
  await save(photo("a", { addedAt: now - 2 * DAY, expiresAt: now + DAY }));
  const before = await db.get("photos", "a");
  for (const duration of [DAY, 2 * DAY]) {
    await expect(
      store.setQuickDuration(db, "a", duration, now),
    ).rejects.toThrow("elapsed");
  }
  expect(await db.get("photos", "a")).toEqual(before);
  const { bytes } = await store.readOriginal(db, "a", now);
  expect(new TextDecoder().decode(bytes)).toBe("a");
});

test("notes and settings survive reopening", async () => {
  await save(photo("a"));
  await store.setNote(db, "a", "Rayure porte d'entrée");
  await store.writeSetting(db, "quickDuration", DAY);
  db.close();
  db = await store.openLibrary();
  const { photos } = await store.readLibrary(db, now);
  expect(photos[0]?.note).toBe("Rayure porte d'entrée");
  expect(await store.readSetting(db, "quickDuration")).toBe(DAY);
});

test("completing the introduction leaves a version 2 library unchanged", async () => {
  await store.createAlbum(db, album("flat"));
  await inAlbum("a", "flat");
  await save(photo("quick", { note: "B2" }));
  await store.writeSetting(db, "quickDuration", DAY);
  const before = await store.readLibrary(db, now);
  expect(await store.readSetting(db, "introSeen")).toBeUndefined();

  await store.writeSetting(db, "introSeen", true);
  db.close();
  db = await store.openLibrary();
  expect(db.version).toBe(2);
  expect(await store.readSetting(db, "introSeen")).toBe(true);
  expect(await store.readSetting(db, "quickDuration")).toBe(DAY);
  expect(await store.readLibrary(db, now)).toEqual(before);
  expect(await stored()).toEqual({
    photos: ["a", "quick"],
    originals: ["a", "quick"],
    albums: ["flat"],
  });
});

describe("upgrade from Lumos 1", () => {
  async function openOld() {
    globalThis.indexedDB = new IDBFactory();
    const old = await openDB("lumos", 1, {
      upgrade(database) {
        for (const name of ["photos", "originals", "albums", "preferences"]) {
          database.createObjectStore(name);
        }
      },
    });
    await old.put("photos", { note: "old" }, "a");
    await old.put("originals", new ArrayBuffer(8), "a");
    await old.put("preferences", 30, "days");
    return old;
  }

  test("erases the old library", async () => {
    (await openOld()).close();
    db = await store.openLibrary();
    expect([...db.objectStoreNames]).toEqual([
      "albums",
      "originals",
      "photos",
      "settings",
    ]);
    expect(await stored()).toEqual({ photos: [], originals: [], albums: [] });
    await save(photo("new"));
    expect((await visible(now)).photos).toEqual(["new"]);
  });

  test("reports a blocked upgrade, then resumes", async () => {
    const old = await openOld();
    const blocked = vi.fn();
    const opening = store.openLibrary({ onBlocked: blocked });
    await vi.waitFor(() => expect(blocked).toHaveBeenCalledOnce());
    old.close();
    db = await opening;
    expect(db.version).toBe(2);
  });
});
