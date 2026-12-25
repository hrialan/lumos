import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { baselineFiles } from "./baseline.ts";

test.use({ serviceWorkers: "block" });

const original = new URL("../../public/icon-192.png", import.meta.url);

async function exportAndEdit(page: Page, title: string, nextTitle: string) {
  await page.locator(".card").filter({ hasText: title }).click();
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  expect(await readFile(await (await download).path())).toEqual(
    await readFile(original),
  );
  await page.locator("#title").fill(nextTitle);
  await page.locator("#save").click();
  await expect(page.locator("dialog")).toBeHidden();
  await expect(
    page.locator(".card").filter({ hasText: nextTitle }),
  ).toBeVisible();
}

test("v1 records and original bytes work in both release directions", async ({
  context,
  page,
}) => {
  const files = baselineFiles();
  let useBaseline = true;
  await context.route("**/lumos/**", (route) => {
    const path = new URL(route.request().url()).pathname.slice(
      "/lumos/".length,
    );
    if (path === "seed")
      return route.fulfill({
        contentType: "text/html",
        body: "<!doctype html>",
      });
    if (!useBaseline) return route.continue();
    const asset = files.get(path || "index.html");
    return asset ? route.fulfill(asset) : route.fulfill({ status: 404 });
  });
  await page.goto("./seed");
  const fixture = await page.evaluate(
    async (originalBytes) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("lumos", 1);
        request.onupgradeneeded = () => {
          for (const name of ["photos", "originals", "albums", "preferences"]) {
            request.result.createObjectStore(name);
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 10;
        const image = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (blob) =>
              blob ? resolve(blob) : reject(new Error("No thumbnail")),
            "image/jpeg",
          );
        });
        const thumb = await image.arrayBuffer();
        const created = Date.now() - 60_000;
        const dated = {
          id: "dated",
          name: "Séjour",
          created,
          expires: created + 86_400_000,
        };
        const legacy = { id: "legacy", name: "Album ancien", created };
        const firstLegacyExpiry = created + 3_600_000;
        const secondLegacyExpiry = created + 7_200_000;
        const photos = [
          {
            id: "quick",
            title: "Clés",
            album: null,
            expires: created + 10_800_000,
          },
          {
            id: "dated-member",
            title: "Entrée",
            album: dated,
            expires: dated.expires,
          },
          {
            id: "legacy-first",
            title: "Cuisine",
            album: legacy,
            expires: firstLegacyExpiry,
          },
          {
            id: "legacy-second",
            title: "Salon",
            album: legacy,
            expires: secondLegacyExpiry,
          },
        ];
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(
            ["photos", "originals", "albums", "preferences"],
            "readwrite",
          );
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error);
          tx.objectStore("albums").put(dated, dated.id);
          tx.objectStore("albums").put(legacy, legacy.id);
          tx.objectStore("preferences").put(0.125, "days");
          for (const photo of photos) {
            tx.objectStore("photos").put(
              {
                ...photo,
                created,
                thumb,
                name: "icon-192.png",
                place: "",
                note: "",
              },
              photo.id,
            );
            tx.objectStore("originals").put(
              {
                bytes: Uint8Array.from(originalBytes).buffer,
                type: "image/png",
              },
              photo.id,
            );
          }
        });
        return { created, firstLegacyExpiry, secondLegacyExpiry };
      } finally {
        db.close();
      }
    },
    Array.from(await readFile(original)),
  );

  await page.goto("./");
  await expect(page.locator("#duration")).toContainText("3 h");
  await exportAndEdit(page, "Clés", "Clés avant migration");

  useBaseline = false;
  await page.goto("./");
  await expect(page.locator("#duration")).toContainText("3 h");
  await exportAndEdit(page, "Clés avant migration", "Clés après migration");
  await page.locator("#albums").click();
  await page.locator(".card").filter({ hasText: "Album ancien" }).click();
  await expect(page.locator(".card")).toHaveCount(2);
  await page.locator(".card").filter({ hasText: "Cuisine" }).click();
  await expect(page.locator("#days")).toBeVisible();
  await expect(page.locator("#days")).toHaveValue(String(1 / 24));
  await page.locator("#close").click();

  await page.locator("#photos").click();
  await page.locator("#files").setInputFiles(
    await readFile(original).then((buffer) => ({
      name: "nouveau.png",
      mimeType: "image/png",
      buffer,
    })),
  );
  await expect(page.locator(".card")).toHaveCount(2);

  const raw = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lumos", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const tx = db.transaction([
        "photos",
        "originals",
        "albums",
        "preferences",
      ]);
      const photos = tx.objectStore("photos").getAll();
      const originals = tx.objectStore("originals").getAll();
      const legacy = tx.objectStore("albums").get("legacy");
      const preference = tx.objectStore("preferences").get("days");
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
      return {
        version: db.version,
        stores: Array.from(db.objectStoreNames),
        legacyDeadline: legacy.result.expires,
        preference: preference.result,
        quickCreated: photos.result.find((photo) => photo.id === "quick")
          .created,
        legacyDeadlines: photos.result
          .filter((photo) => photo.album?.id === "legacy")
          .map((photo) => photo.expires),
        duration:
          photos.result.find((photo) => photo.name === "nouveau.png").expires -
          photos.result.find((photo) => photo.name === "nouveau.png").created,
        buffers:
          photos.result.every((photo) => photo.thumb instanceof ArrayBuffer) &&
          originals.result.every(
            (record) => record.bytes instanceof ArrayBuffer,
          ),
      };
    } finally {
      db.close();
    }
  });
  expect(raw).toEqual({
    version: 1,
    stores: ["albums", "originals", "photos", "preferences"],
    legacyDeadline: undefined,
    preference: 0.125,
    quickCreated: fixture.created,
    legacyDeadlines: [fixture.firstLegacyExpiry, fixture.secondLegacyExpiry],
    duration: 10_800_000,
    buffers: true,
  });

  useBaseline = true;
  await page.goto("./");
  await expect(page.locator("#duration")).toContainText("3 h");
  await expect(page.locator(".card")).toHaveCount(2);
  await exportAndEdit(
    page,
    "Clés après migration",
    "Clés retour à la référence",
  );
});
