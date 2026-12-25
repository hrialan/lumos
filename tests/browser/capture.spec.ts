import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { makeAlbum, readLibrary, samplePath } from "./storage-fixture.ts";

test.use({ serviceWorkers: "block" });

type CameraWindow = Window & { testCameraStreams?: MediaStream[] };

async function simulatedCamera(
  page: Page,
  mode: "ready" | "late" | "denied" = "ready",
) {
  await page.addInitScript((mode) => {
    const streams: MediaStream[] = [];
    Object.defineProperty(window, "testCameraStreams", { value: streams });
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        async getUserMedia() {
          if (mode === "denied")
            throw new DOMException("Test permission", "NotAllowedError");
          if (mode === "late") {
            document.documentElement.dataset.permissionPending = "true";
            await new Promise<void>((resolve) => {
              document.addEventListener("grant-test-camera", () => resolve(), {
                once: true,
              });
            });
          }
          const canvas = document.createElement("canvas");
          canvas.width = 640;
          canvas.height = 480;
          const drawing = canvas.getContext("2d");
          if (!drawing) throw new Error("Cannot create synthetic stream");
          drawing.fillStyle = "#ffae78";
          const paint = () =>
            drawing.fillRect(0, 0, canvas.width, canvas.height);
          paint();
          const timer = setInterval(paint, 60);
          const stream = canvas.captureStream(10);
          const track = stream.getVideoTracks()[0];
          const stop = track.stop.bind(track);
          track.stop = () => {
            clearInterval(timer);
            stop();
          };
          streams.push(stream);
          return stream;
        },
      },
    });
  }, mode);
}

async function expectCameraStopped(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as CameraWindow).testCameraStreams?.map((stream) =>
          stream.getTracks().map((track) => track.readyState),
        ),
      ),
    )
    .toEqual([["ended"]]);
}

test("single viewfinder capture saves outside albums and stops the stream", async ({
  page,
}) => {
  await simulatedCamera(page);
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.locator("#capture").click();
  await page.locator(".shutter").click();
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator("video")).toHaveCount(0);
  await expectCameraStopped(page);
  const library = await readLibrary(page);
  expect(library.photos[0].album).toBeNull();
  expect(library.originalIds).toEqual([library.photos[0].id]);
});

test("series can retry a failed write and releases the active stream on backgrounding", async ({
  page,
}) => {
  await simulatedCamera(page);
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await makeAlbum(page, "État des lieux");
  await page.locator("#capture").click();
  const shutter = page.locator(".shutter");
  await shutter.click();
  await expect(page.locator("#series-status")).toContainText("1 photo");
  await shutter.click();
  await expect(page.locator("#series-status")).toContainText("2 photos");
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (value, key) {
      if (this.name === "originals") {
        IDBObjectStore.prototype.add = add;
        throw new DOMException("Test storage quota", "QuotaExceededError");
      }
      return add.call(this, value, key);
    };
  });
  await shutter.click();
  await expect(page.locator("#error")).toContainText("Stockage plein");
  await expect(page.locator("#series-status")).toHaveText(
    "Photo non enregistrée.",
  );
  await shutter.click();
  await expect(page.locator("#series-status")).toContainText("3 photos");
  await expect(page.locator("#error")).toBeHidden();
  await page
    .locator("#latest")
    .evaluate((image: HTMLImageElement) => image.decode());
  await page.setViewportSize({ width: 667, height: 320 });
  await expect(shutter).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("video")).toHaveCount(0);
  await expectCameraStopped(page);
  await expect(page.locator(".card")).toHaveCount(3);
  expect(
    await page.locator(".card img").evaluateAll(async (images) => {
      const canvas = document.createElement("canvas");
      const drawing = canvas.getContext("2d");
      if (!drawing) return false;
      for (const element of images) {
        const image = element as HTMLImageElement;
        await image.decode();
        drawing.drawImage(image, 0, 0);
        if (drawing.getImageData(0, 0, 1, 1).data[0] < 240) return false;
      }
      return true;
    }),
  ).toBe(true);
  const library = await readLibrary(page);
  expect(
    library.photos.every((photo) => photo.album?.id === library.albums[0].id),
  ).toBe(true);
  expect(library.originalIds).toHaveLength(3);
});

test("a permission grant arriving after closure immediately releases its stream", async ({
  page,
}) => {
  await simulatedCamera(page, "late");
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.locator("#capture").click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-permission-pending",
    "true",
  );
  await page.locator("#close").click();
  await page.evaluate(() =>
    document.dispatchEvent(new Event("grant-test-camera")),
  );
  await expectCameraStopped(page);
  await expect(page.locator("video")).toHaveCount(0);
  expect((await readLibrary(page)).photos).toEqual([]);
});

test("denied album camera access offers a picker and cancelling saves no record", async ({
  page,
}) => {
  await simulatedCamera(page, "denied");
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await makeAlbum(page, "Photos de test");
  await page.locator("#capture").click();
  await expect(page.locator("#heading")).toHaveText(
    "Appareil photo indisponible",
  );
  const picker = page.waitForEvent("filechooser");
  await page.locator("#system").click();
  const chooser = await picker;
  expect(chooser.isMultiple()).toBe(false);
  await expect(page.locator("#native")).toHaveAttribute(
    "capture",
    "environment",
  );
  await page.locator("#native").dispatchEvent("cancel");
  expect((await readLibrary(page)).photos).toEqual([]);

  await page.locator("#capture").click();
  const retry = page.waitForEvent("filechooser");
  await page.locator("#system").click();
  await (await retry).setFiles(fileURLToPath(samplePath));
  await expect(page.locator(".card")).toHaveCount(1);
  const library = await readLibrary(page);
  expect(library.photos[0].album?.id).toBe(library.albums[0].id);
});

test("a mobile quick capture uses one rear-facing picker and supports cancellation", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "userAgent", { value: "iPhone" }),
  );
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  const picker = page.waitForEvent("filechooser");
  await page.locator("#capture").click();
  expect((await picker).isMultiple()).toBe(false);
  await expect(page.locator("#native")).toHaveAttribute(
    "capture",
    "environment",
  );
  await expect(page.locator("video")).toHaveCount(0);
  await page.locator("#native").dispatchEvent("cancel");
  expect((await readLibrary(page)).photos).toEqual([]);

  const retry = page.waitForEvent("filechooser");
  await page.locator("#capture").click();
  await (await retry).setFiles(fileURLToPath(samplePath));
  await expect(page.locator(".card")).toHaveCount(1);
});
