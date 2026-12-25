import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import {
  countStored,
  createAlbum,
  importPhotos,
  jpeg,
  png,
  takePhoto,
  test,
  thumbnails,
} from "./helpers.ts";

type Shared = { name: string; type: string; size: number }[];

/** Replaces the share sheet, which tests cannot drive. */
async function stubShare(page: Page, outcome: "shared" | "AbortError") {
  await page.addInitScript((result) => {
    const target = globalThis as unknown as { shared: Shared };
    target.shared = [];
    Object.assign(Navigator.prototype, {
      canShare: () => true,
      share: async ({ files }: { files: File[] }) => {
        if (!navigator.userActivation.isActive) {
          throw new DOMException("no tap", "NotAllowedError");
        }
        if (result !== "shared") throw new DOMException("closed", result);
        target.shared = files.map(({ name, type, size }) => ({
          name,
          type,
          size,
        }));
      },
    });
  }, outcome);
}

const shared = (page: Page) =>
  page.evaluate(() => (globalThis as unknown as { shared: Shared }).shared);

async function fillAlbum(page: Page) {
  await createAlbum(page, "Rue Oberkampf");
  await importPhotos(page, [png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(2);
}

const openExport = (page: Page) =>
  page.getByRole("button", { name: "Exporter l’album" }).click();
const sendButton = (page: Page) =>
  page.getByRole("button", { name: "Partager" });

test("shares the original of one photo", async ({ page }) => {
  await stubShare(page, "shared");
  await page.goto("./");
  await takePhoto(page, "Prendre une photo", jpeg);
  await thumbnails(page).click();
  await sendButton(page).click();
  await expect.poll(() => shared(page)).toHaveLength(1);
  const [file] = await shared(page);
  expect(file).toMatchObject({ type: "image/jpeg", size: jpeg.buffer.length });
  expect(file!.name).toMatch(/^\d{4}-\d\d-\d\d_\d\dh\d\d\.jpg$/);
});

test("shares an album as a ZIP or as images", async ({ page }) => {
  await stubShare(page, "shared");
  await fillAlbum(page);
  await openExport(page);
  await sendButton(page).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await shared(page)).toMatchObject([
    { name: "Rue Oberkampf.zip", type: "application/zip" },
  ]);
  await openExport(page);
  await page.getByRole("radio", { name: "Des images séparées" }).check();
  await sendButton(page).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const files = await shared(page);
  expect(files.map(({ size }) => size).sort()).toEqual(
    [png.buffer.length, jpeg.buffer.length].sort(),
  );
});

test("a closed share sheet is not an error", async ({ page }) => {
  await stubShare(page, "AbortError");
  await fillAlbum(page);
  await openExport(page);
  await sendButton(page).click();
  await expect(sendButton(page)).toBeEnabled();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect((await countStored(page)).photos).toBe(2);
});

test("downloads the ZIP when files cannot be shared", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(Navigator.prototype, { canShare: undefined });
  });
  await fillAlbum(page);
  await openExport(page);
  await expect(page.getByRole("radio")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger" }).click();
  const file = await download;
  // WebKit on Linux replaces the space.
  expect(file.suggestedFilename()).toMatch(/^Rue[ _]Oberkampf\.zip$/);
  const bytes = readFileSync(await file.path());
  expect(bytes.includes(jpeg.buffer)).toBe(true);
  expect(bytes.includes(png.buffer)).toBe(true);
});

test("an unreadable original stops the export", async ({ page }) => {
  await stubShare(page, "shared");
  await fillAlbum(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open("lumos");
        request.onsuccess = () => {
          const tx = request.result.transaction("originals", "readwrite");
          const store = tx.objectStore("originals");
          store.getAllKeys().onsuccess = (event) => {
            const keys = (event.target as IDBRequest<IDBValidKey[]>).result;
            store.delete(keys[1]!);
          };
          tx.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );
  await openExport(page);
  await expect(page.getByRole("alert")).toContainText("L’export a échoué");
  await expect(sendButton(page)).toBeDisabled();
  expect(await shared(page)).toEqual([]);
  expect((await countStored(page)).photos).toBe(2);
});
