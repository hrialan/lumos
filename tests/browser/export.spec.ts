import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { makeAlbum, readLibrary, samplePath } from "./storage-fixture.ts";

test.use({ serviceWorkers: "block" });

async function albumWithDuplicates(page: Page) {
  const files = await Promise.all([
    readFile(samplePath),
    readFile(new URL("../../public/icon-180.png", import.meta.url)),
  ]);
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await makeAlbum(page, "Documents");
  await page.locator("#files").setInputFiles(
    files.map((buffer) => ({
      name: "preuve.png",
      mimeType: "image/png",
      buffer,
    })),
  );
  await expect(page.locator(".card")).toHaveCount(2);
  return files;
}

test("single downloads and distinct ZIP entries preserve bytes and CRC", async ({
  page,
}) => {
  const inputs = await albumWithDuplicates(page);
  const singles: Buffer[] = [];
  for (const card of await page.locator(".card").all()) {
    await card.click();
    const download = page.waitForEvent("download");
    await page.locator("#download").click();
    const original = await download;
    expect(original.suggestedFilename()).toBe("preuve.png");
    singles.push(await readFile(await original.path()));
    await page.locator("#close").click();
  }
  expect(
    singles
      .map((file) => inputs.findIndex((input) => file.equals(input)))
      .sort(),
  ).toEqual([0, 1]);

  const download = page.waitForEvent("download");
  await page.locator("#export").click();
  const zip = await download;
  expect(zip.suggestedFilename()).toBe("Documents.zip");
  const path = await zip.path();
  // Info-ZIP checks the archive's CRCs independently of the application writer.
  execFileSync("unzip", ["-tqq", path]);
  const names = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" })
    .trim()
    .split("\n");
  expect(names).toEqual(["1-preuve.png", "2-preuve.png"]);
  expect(
    names.map((name) => execFileSync("unzip", ["-p", path, name])),
  ).toEqual(singles);
});

test("a missing original fails the archive and leaves other downloads available", async ({
  page,
}) => {
  await albumWithDuplicates(page);
  const { photos } = await readLibrary(page);
  await page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("lumos", 1);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("originals", "readwrite");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        tx.objectStore("originals").delete(id);
      });
    } finally {
      db.close();
    }
  }, photos[0].id);
  await page.evaluate(() => {
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download.endsWith(".zip"))
        document.documentElement.dataset.zipDownloaded = "true";
      click.call(this);
    };
  });

  await page.locator("#export").click();
  await expect(page.locator("#toast")).toContainText(
    "Télécharge les photos séparément",
  );
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-zip-downloaded",
    "true",
  );
  const [available] = (await readLibrary(page)).photos.filter(
    ({ id }) => id !== photos[0].id,
  );
  const visibleOrder = [...photos].sort((a, b) => b.created - a.created);
  await page
    .locator(".card")
    .nth(visibleOrder.findIndex(({ id }) => id === available.id))
    .click();
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  expect(await (await download).failure()).toBeNull();
});
