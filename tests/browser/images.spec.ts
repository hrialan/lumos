import { expect, test } from "@playwright/test";

// Loads the module from the development server: the build does not expose it.
const devServer = "http://127.0.0.1:4174/lumos/";
const modulePath = "/lumos/src/lib/images.ts";

test.beforeEach(({ page }) => page.goto(devServer));

test("keeps the original bytes and makes a small JPEG", async ({ page }) => {
  const result = await page.evaluate(async (path) => {
    const { readImage } = (await import(
      path
    )) as typeof import("../../src/lib/images.ts");
    const source = await (
      await fetch("tests/fixtures/hills.jpg")
    ).arrayBuffer();
    const yesterday = Date.UTC(2026, 11, 24, 20);
    const image = await readImage(
      new File([source], "hills.jpg", {
        type: "image/jpeg",
        lastModified: yesterday,
      }),
      Date.UTC(2026, 11, 25),
    );
    const received = new Uint8Array(image.bytes);
    const thumb = await createImageBitmap(new Blob([image.thumb]));
    return {
      identical:
        received.length === source.byteLength &&
        new Uint8Array(source).every((byte, i) => byte === received[i]),
      dated: image.takenAt === yesterday,
      type: image.type,
      name: image.name,
      shortSide: Math.min(thumb.width, thumb.height),
      smaller: image.thumb.byteLength < source.byteLength / 4,
    };
  }, modulePath);
  expect(result).toEqual({
    identical: true,
    dated: true,
    type: "image/jpeg",
    name: "hills.jpg",
    shortSide: 400,
    smaller: true,
  });
});

test("uses the addition time when the file has no date", async ({ page }) => {
  const takenAt = await page.evaluate(async (path) => {
    const { readImage } = (await import(
      path
    )) as typeof import("../../src/lib/images.ts");
    const source = await (await fetch("icon-192.png")).blob();
    const file = new File([source], "a.png", { lastModified: 0 });
    return (await readImage(file, 1234)).takenAt;
  }, modulePath);
  expect(takenAt).toBe(1234);
});

test("rejects an unreadable image", async ({ page }) => {
  const outcome = await page.evaluate(async (path) => {
    const { readImage } = (await import(
      path
    )) as typeof import("../../src/lib/images.ts");
    const file = new File(["not an image"], "a.jpg", { type: "image/jpeg" });
    return readImage(file, 0).then(
      () => "accepted",
      () => "rejected",
    );
  }, modulePath);
  expect(outcome).toBe("rejected");
});
