import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import type { Album, Photo } from "../../src/domain/records.ts";

export const samplePath = new URL("../../public/icon-192.png", import.meta.url);

export async function makeAlbum(page: Page, name: string, days?: number) {
  await page.locator("#albums").click();
  await page.locator("#new").click();
  await page.locator("#name").fill(name);
  if (days !== undefined)
    await page.locator("#albumDays").selectOption(String(days));
  await page.locator("#create").click();
  await expect(page.locator("#manage")).toBeVisible();
}

export async function readLibrary(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("lumos", 1);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      const tx = db.transaction([
        "albums",
        "photos",
        "originals",
        "preferences",
      ]);
      const albums = tx.objectStore("albums").getAll();
      const photos = tx.objectStore("photos").getAll();
      const originals = tx.objectStore("originals").getAllKeys();
      const preferences = tx.objectStore("preferences").get("days");
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      return {
        albums: albums.result as Album[],
        photos: (photos.result as Photo[]).map(({ thumb, ...photo }) => ({
          ...photo,
          thumbnailBytes: thumb.byteLength,
        })),
        originalIds: originals.result as string[],
        days: preferences.result as number | undefined,
      };
    } finally {
      db.close();
    }
  });
}
