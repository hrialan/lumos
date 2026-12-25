import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { makeAlbum, readLibrary, samplePath } from "./storage-fixture.ts";

test.use({ serviceWorkers: "block" });

const sample = fileURLToPath(samplePath);
const initial = new Date("2026-03-28T12:00:00Z");
const afterOneHour = new Date(initial.getTime() + 3_660_000);

test("quota failure rolls back an original already written and preserves a partial import", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await makeAlbum(page, "Inventaire");
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    const put = IDBObjectStore.prototype.put;
    const written = new Set<IDBValidKey>();
    let photoWrites = 0;
    IDBObjectStore.prototype.add = function (value, key) {
      const request = add.call(this, value, key);
      if (this.name === "originals" && key !== undefined) {
        request.addEventListener("success", () => written.add(key), {
          once: true,
        });
      }
      return request;
    };
    IDBObjectStore.prototype.put = function (value, key) {
      if (
        this.name === "photos" &&
        ++photoWrites === 2 &&
        key !== undefined &&
        written.has(key)
      ) {
        document.documentElement.dataset.originalWritten = "true";
        throw new DOMException("Test quota", "QuotaExceededError");
      }
      return put.call(this, value, key);
    };
  });

  await page.locator("#files").setInputFiles([sample, sample, sample]);
  await expect(page.locator("#toast")).toContainText("1 sur 3");
  await expect(page.locator("#toast")).toContainText("Stockage plein");
  await expect(page.locator("html")).toHaveAttribute(
    "data-original-written",
    "true",
  );
  await page.reload();
  await expect(page.getByText("Aucune photo")).toBeVisible();
  const data = await readLibrary(page);
  expect(data.albums).toHaveLength(1);
  expect(data.photos).toHaveLength(1);
  expect(data.photos[0].album?.id).toBe(data.albums[0].id);
  expect(data.photos[0].thumbnailBytes).toBeGreaterThan(0);
  expect(data.originalIds).toEqual([data.photos[0].id]);
  expect(data.days).toBeUndefined();
});

test("cancelled album deletion preserves all stores and confirmation removes only its members", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.locator("#files").setInputFiles(sample);
  await expect(page.locator(".card")).toHaveCount(1);
  await makeAlbum(page, "À supprimer");
  await page.locator("#files").setInputFiles([sample, sample]);
  await expect(page.locator(".card")).toHaveCount(2);
  const initialData = await readLibrary(page);
  expect(initialData.originalIds).toHaveLength(3);

  await page.locator("#manage").click();
  await page.locator("#remove").click();
  await page.locator("#no").click();
  await page.reload();
  await expect(page.locator(".card")).toHaveCount(1);
  expect(await readLibrary(page)).toEqual(initialData);

  await page.locator("#albums").click();
  await page.locator(".card").filter({ hasText: "À supprimer" }).click();
  await page.locator("#manage").click();
  await page.locator("#remove").click();
  await page.locator("#yes").click();
  await expect(page.getByText("Aucun album")).toBeVisible();
  await page.reload();
  await expect(page.locator(".card")).toHaveCount(1);
  const surviving = initialData.photos.filter((photo) => photo.album === null);
  expect(await readLibrary(page)).toEqual({
    albums: [],
    photos: surviving,
    originalIds: surviving.map(({ id }) => id),
    days: initialData.days,
  });
});

test("resuming removes expired album records and their originals", async ({
  page,
}) => {
  await page.clock.install({ time: initial });
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.locator("#files").setInputFiles(sample);
  await expect(page.locator(".card")).toHaveCount(1);
  await makeAlbum(page, "De courte durée", 1 / 24);
  await page.locator("#files").setInputFiles(sample);
  await expect(page.locator(".card")).toHaveCount(1);
  const before = await readLibrary(page);
  expect(before.originalIds).toHaveLength(2);

  await page.clock.setSystemTime(afterOneHour);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.getByText("Aucun album")).toBeVisible();
  await page.reload();
  await expect(page.locator(".card")).toHaveCount(1);
  const surviving = before.photos.filter(({ album }) => album === null);
  expect(await readLibrary(page)).toEqual({
    albums: [],
    photos: surviving,
    originalIds: surviving.map(({ id }) => id),
    days: before.days,
  });
});

test("an album expiring while an image decodes cannot acquire an orphan original", async ({
  page,
}) => {
  await page.clock.install({ time: initial });
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await makeAlbum(page, "Album en cours", 1 / 24);
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      if (this.src.startsWith("blob:")) {
        document.documentElement.dataset.decodingPaused = "true";
        await new Promise<void>((resolve) => {
          document.addEventListener("finish-test-decode", () => resolve(), {
            once: true,
          });
        });
      }
    };
  });

  await page.locator("#files").setInputFiles(sample);
  await expect(page.locator("html")).toHaveAttribute(
    "data-decoding-paused",
    "true",
  );
  await page.clock.setSystemTime(afterOneHour);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("finish-test-decode")),
  );
  await expect(page.locator("#toast")).toContainText("0 sur 1");
  await page.reload();
  await expect(page.getByText("Aucune photo")).toBeVisible();
  expect(await readLibrary(page)).toEqual({
    albums: [],
    photos: [],
    originalIds: [],
    days: undefined,
  });
});

test("album duration edits keep creation time and a foreground deadline closes photo detail", async ({
  page,
}) => {
  await page.clock.install({ time: initial });
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await makeAlbum(page, "Échéances", 30);
  await page.locator("#files").setInputFiles(sample);
  await expect(page.locator(".card")).toHaveCount(1);
  const old = await readLibrary(page);
  expect(old.albums[0].expires).toBe(old.albums[0].created + 30 * 86_400_000);
  expect(old.photos[0].expires).toBe(old.albums[0].expires);
  await page.locator("#duration").click();
  await page.locator("#albumDays").selectOption("7");
  await page.locator("#apply").click();
  await expect(page.locator("dialog")).toBeHidden();
  const updated = await readLibrary(page);
  expect(updated.albums[0].expires).toBe(
    old.albums[0].created + 7 * 86_400_000,
  );
  expect(updated.photos[0].expires).toBe(updated.albums[0].expires);

  await page.locator("#photos").click();
  await page.locator("#duration").click();
  await page.locator("#default").selectOption("0.125");
  await page.locator("#ok").click();
  await page.locator("#files").setInputFiles(sample);
  await page.locator(".card").click();
  const data = await readLibrary(page);
  const quick = data.photos.find((photo) => photo.album === null)!;
  await page.clock.setSystemTime(quick.expires);
  await page.clock.runFor(60_000);
  await expect(page.locator("dialog")).toBeHidden();
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.reload();
  await expect(page.locator("#duration")).toContainText("3 h");
  expect((await readLibrary(page)).originalIds).not.toContain(quick.id);
});
