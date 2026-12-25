import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { makeAlbum, readLibrary, samplePath } from "./storage-fixture.ts";

test.use({ serviceWorkers: "block" });

const production = "https://hrialan.github.io/lumos/";

type MetricsWindow = Window & { lumosTestEvents?: string[] };

test("a move cannot report success after a second tab deletes the photo", async ({
  baseURL,
  context,
  page,
  request,
}) => {
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    if (url.startsWith("blob:")) return route.continue();
    if (!url.startsWith(production) || !baseURL) return route.abort();
    const target = new URL(url.slice(production.length), baseURL).href;
    if (!target.startsWith(baseURL)) return route.abort();
    const response = await request.get(target, { maxRedirects: 0 });
    return route.fulfill({ response });
  });
  await context.addInitScript(() => {
    // Replace the counter script in the test document. Network payloads and
    // integrity are exercised independently with the pinned script.
    const metrics: string[] = [];
    Object.defineProperty(window, "lumosTestEvents", { value: metrics });
    const append = HTMLHeadElement.prototype.append;
    HTMLHeadElement.prototype.append = function (...nodes) {
      const first = nodes[0];
      if (
        first instanceof HTMLScriptElement &&
        first.src === "https://gc.zgo.at/count.v5.js"
      ) {
        const counter: {
          get_data(data?: { path?: string }): { p?: string; b: boolean };
          count(data: { path?: string }): void;
        } = {
          get_data: () => ({ b: false }),
          count(data) {
            const path = this.get_data(data).p;
            if (path) metrics.push(path);
          },
        };
        Object.defineProperty(window, "goatcounter", { value: counter });
        queueMicrotask(() => first.dispatchEvent(new Event("load")));
      } else {
        append.call(this, ...nodes);
      }
    };
  });

  await page.goto(production);
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.locator("#files").setInputFiles(fileURLToPath(samplePath));
  await expect(page.locator(".card")).toHaveCount(1);
  await makeAlbum(page, "Destination");
  const {
    albums: [album],
  } = await readLibrary(page);
  await page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("lumos", 1);
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction("albums", "readwrite");
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
        const albums = transaction.objectStore("albums");
        const read = albums.get(id);
        read.onsuccess = () => {
          const album = read.result;
          delete album.expires;
          albums.put(album, id);
        };
      });
    } finally {
      db.close();
    }
  }, album.id);

  await page.reload();
  await expect(page.locator(".card")).toHaveCount(1);
  await page.locator(".card").click();
  await page.locator("#group").selectOption(album.id);
  await page.locator("#days").selectOption("7");
  await expect
    .poll(() => page.evaluate(() => (window as MetricsWindow).lumosTestEvents))
    .toContain("/lumos/");

  const other = await context.newPage();
  await other.addInitScript(() => {
    // Delay the refresh hint so the draft reaches storage before refreshing.
    BroadcastChannel.prototype.postMessage = () => {};
  });
  await other.goto(production);
  await other.locator(".card").click();
  await other.locator("#delete").click();
  await other.locator("#yes").click();
  await expect(other.getByText("Aucune photo")).toBeVisible();
  await expect(page.locator("dialog")).toBeVisible();

  await page.locator("#save").click();
  await expect(page.locator("#toast")).toContainText("n’est plus disponible");
  await expect(page.locator("#toast")).not.toContainText("Photo déplacée");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  expect(
    await page.evaluate(() => (window as MetricsWindow).lumosTestEvents),
  ).not.toContain("retention_changed");
  const after = await readLibrary(page);
  expect(after.photos).toEqual([]);
  expect(after.originalIds).toEqual([]);
  expect(after.albums).toHaveLength(1);
});
