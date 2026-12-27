import { expect, type Page } from "@playwright/test";
import {
  createAlbum,
  firstScreen,
  importPhotos,
  jpeg,
  png,
  setNote,
  takePhoto,
  takeQuickPhoto,
  test,
  thumbnails,
} from "./helpers.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Takes a photo with this note and duration. */
async function take(page: Page, note: string, duration: string, file = png) {
  await takePhoto(page, file);
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("radio", { name: duration }).check();
  await sheet.getByRole("textbox", { name: "Note" }).fill(note);
  await sheet.getByRole("button", { name: "Terminer" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(photo(page, note)).toHaveCount(1);
}

const photo = (page: Page, note: string) =>
  thumbnails(page).and(page.getByRole("link", { name: note }));

async function expectNames(page: Page, names: RegExp[]) {
  await expect(thumbnails(page)).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(thumbnails(page).nth(index)).toHaveAccessibleName(name);
  }
}

/** Between the photos, and around them. */
const GAP = 8;

/** Boxes of the photos, in the order of the page. */
const boxes = (page: Page) =>
  page.locator("[data-id]").evaluateAll((tiles) =>
    tiles.map((tile) => {
      const { x, y, width, height } = tile.getBoundingClientRect();
      return { x, y: y + scrollY, width, height };
    }),
  );

test("the next photo to expire comes first", async ({ page }) => {
  await page.clock.install();
  await page.goto("./");
  await take(page, "Semaine", "7 jours");
  await take(page, "Heure", "1 heure");
  await take(page, "Trois", "3 jours");
  await expectNames(page, [
    /^S’efface dans 1\sheure, Heure, photo du /,
    /^S’efface dans 3\sjours, Trois, photo du /,
    /^S’efface dans 7\sjours, Semaine, photo du /,
  ]);
});

test("extending the first photo gives its place to the next", async ({
  page,
}) => {
  await page.goto("./");
  await take(page, "Heure", "1 heure");
  await take(page, "Trois", "3 jours");
  await expect(thumbnails(page)).toContainText(["Heure", "3 j"]);
  await photo(page, "Heure").click();
  await page.getByRole("radio", { name: "30 jours" }).check();
  await expect(page.getByText("30 jours", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Fermer la photo" }).click();
  await expect(thumbnails(page)).toContainText(["Trois", "30 j"]);
});

test("less than a day left is highlighted", async ({ page }) => {
  await page.goto("./");
  await take(page, "Heure", "1 heure");
  await take(page, "Un", "1 jour");
  await take(page, "Trois", "3 jours");
  const highlight = "rgb(127, 240, 224)";
  await expect(photo(page, "Heure").locator("b")).toHaveCSS("color", highlight);
  await expect(photo(page, "Un").locator(".badge")).toHaveCSS(
    "background-color",
    highlight,
  );
  await expect(photo(page, "Trois").locator(".badge")).not.toHaveCSS(
    "background-color",
    highlight,
  );
  await expect(photo(page, "Un").locator("img")).toHaveCSS("opacity", "1");
});

for (const width of [390, 844, 1280]) {
  test(`leaves no hole at ${width} px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: width === 844 ? 390 : 844 });
    await page.goto("./");
    let count = 0;
    for (const added of [1, 1, 1, 9]) {
      await importPhotos(page, Array(added).fill(png));
      count += added;
      await expect(thumbnails(page)).toHaveCount(count);
      const tiles = await boxes(page);
      // Each photo with the gap that follows it.
      const area = (list: typeof tiles) =>
        list.reduce((sum, t) => sum + (t.width + GAP) * (t.height + GAP), 0);
      if (count > 1 && count < 4) {
        // Together, the photos fill the rectangle that surrounds them.
        const right = Math.max(...tiles.map((t) => t.x + t.width));
        const bottom = Math.max(...tiles.map((t) => t.y + t.height));
        const left = Math.min(...tiles.map((t) => t.x));
        const top = Math.min(...tiles.map((t) => t.y));
        const whole = (right - left + GAP) * (bottom - top + GAP);
        expect(area(tiles) / whole, `${count} photos`).toBeGreaterThan(0.98);
      }
      if (count === 12) {
        const [first, second, third, ...others] = tiles.map(
          (t) => t.width * t.height,
        );
        expect(first).toBeGreaterThan(second!);
        expect(third! / second!).toBeCloseTo(1, 2);
        expect(second).toBeGreaterThan(1.5 * Math.max(...others));
        if (width === 390)
          expect(tiles[0]!.width).toBeCloseTo(390 - 2 * GAP, 0);
        // Only the last row can be incomplete.
        const last = Math.max(...tiles.map((t) => t.y));
        const above = tiles.filter((t) => t.y < last - 1);
        const frame = (Math.min(width, 1024) - GAP) * (last - tiles[0]!.y);
        expect(area(above) / frame).toBeGreaterThan(0.96);
      }
    }
  });
}

test("the first photo shows its original, others their thumbnail", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const urls = new Set<string>();
    Object.assign(globalThis, { urls });
    const { createObjectURL, revokeObjectURL } = URL;
    URL.createObjectURL = (source) => {
      const url = createObjectURL.call(URL, source);
      urls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      urls.delete(url);
      revokeObjectURL.call(URL, url);
    };
  });
  const urls = () =>
    page.evaluate(
      () => (globalThis as unknown as { urls: Set<string> }).urls.size,
    );
  await page.goto("./");
  await importPhotos(page, [jpeg, jpeg, png]);
  await expect(thumbnails(page)).toHaveCount(3);
  await expect(thumbnails(page).first().locator("img")).toHaveCount(2);
  await expect(thumbnails(page).first().locator("img").last()).toHaveJSProperty(
    "naturalWidth",
    2172,
  );
  await expect(thumbnails(page).nth(1).locator("img")).toHaveCount(1);
  expect(await urls()).toBe(4);
  await page.goto("./#/settings");
  await expect(page.getByText("Lumos, version")).toBeVisible();
  await expect.poll(urls).toBe(0);
});

test("the thumbnail stays when the original cannot be read", async ({
  page,
}) => {
  await page.goto("./");
  await importPhotos(page, jpeg);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open("lumos");
        request.onsuccess = () => {
          const tx = request.result.transaction("originals", "readwrite");
          tx.objectStore("originals").clear();
          tx.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  const images = thumbnails(page).locator("img");
  await expect(images).toHaveCount(1);
  await expect(images).toBeVisible();
  await expect(images).not.toHaveJSProperty("naturalWidth", 0);
});

test("the text is readable on a white photo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const white = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 800;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, 800, 800);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await take(
    page,
    "Une note assez longue pour prendre deux lignes",
    "1 heure",
    {
      name: "white.png",
      mimeType: "image/png",
      buffer: Buffer.from(white, "base64"),
    },
  );
  await expect(thumbnails(page).locator("img")).toHaveCount(2);
  const statement = page.getByText("Tes photos restent sur cet appareil");
  await expect(statement).toBeInViewport({ ratio: 1 });
  const texts = await page
    .locator(".countdown > *, .photo a span")
    .evaluateAll((elements) =>
      elements.map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const { color, fontSize } = getComputedStyle(element);
        return { x, y, width, height, color, large: parseFloat(fontSize) > 24 };
      }),
    );
  expect(texts).toHaveLength(4);
  // The background alone.
  await page.evaluate(() => {
    for (const element of document.querySelectorAll<HTMLElement>(
      ".countdown > *, .photo a",
    )) {
      element.style.visibility = "hidden";
    }
  });
  const shot = (await page.screenshot()).toString("base64");
  const contrasts = await page.evaluate(
    async ({ shot, texts }) => {
      const bytes = Uint8Array.from(atob(shot), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const scale = bitmap.width / innerWidth;
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(bitmap, 0, 0);
      const luminance = (rgb: ArrayLike<number>) => {
        const [r, g, b] = [0, 1, 2].map((i) => {
          const value = rgb[i]! / 255;
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      return texts.map(({ x, y, width, height, color, large }) => {
        const text = luminance(color.match(/\d+/g)!.map(Number));
        const { data } = context.getImageData(
          x * scale,
          y * scale,
          width * scale,
          height * scale,
        );
        let brightest = 0;
        for (let i = 0; i < data.length; i += 4) {
          brightest = Math.max(brightest, luminance(data.subarray(i, i + 3)));
        }
        return { large, contrast: (text + 0.05) / (brightest + 0.05) };
      });
    },
    { shot, texts },
  );
  for (const { large, contrast } of contrasts) {
    expect(contrast).toBeGreaterThan(large ? 3 : 4.5);
  }
});

test.describe("erasure on screen", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.goto("./");
    await take(page, "Heure", "1 heure");
    await take(page, "Trois", "3 jours", jpeg);
    await take(page, "Semaine", "7 jours");
  });
  const expire = async (page: Page) => {
    await page.clock.fastForward(HOUR - 10_000);
    await page.clock.runFor(31_000);
  };

  test("the photo breaks into squares and the next takes its place", async ({
    page,
  }) => {
    await photo(page, "Heure").focus();
    await expire(page);
    await expect(page.locator("[data-id] canvas")).toHaveCount(36);
    await expect(page.getByRole("status")).toHaveText(
      "Une photo s’est effacée.",
    );
    await expect(photo(page, "Trois")).toBeFocused();
    await expect(page.locator("[data-id]")).toHaveCount(2);
    await expect(thumbnails(page).first()).toHaveText(/2\sjours\s*Trois/);
  });

  test("nothing moves under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    // WebKit tells an open page about the emulated setting with a delay.
    await page.reload();
    await expect(page.locator("[data-id]")).toHaveCount(3);
    await page.evaluate(() => {
      const seen = globalThis as unknown as { animated: number };
      seen.animated = 0;
      const { animate } = Element.prototype;
      Element.prototype.animate = function (frames, options) {
        const duration =
          typeof options === "object" ? options.duration : options;
        if (duration) seen.animated++;
        return animate.call(this, frames, options);
      };
    });
    await expire(page);
    await expect(page.locator("[data-id]")).toHaveCount(2);
    await expect(page.getByRole("status")).toHaveText(
      "Une photo s’est effacée.",
    );
    expect(
      await page.evaluate(
        () => (globalThis as unknown as { animated: number }).animated,
      ),
    ).toBe(0);
  });
});

test("the last photo erases itself before the first screen", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("./");
  await take(page, "Heure", "1 heure");
  await page.clock.fastForward(HOUR - 10_000);
  await page.clock.runFor(31_000);
  await expect(page.locator("[data-id] canvas")).toHaveCount(36);
  await expect(firstScreen(page)).toBeVisible();
});

for (const [width, height] of [
  [320, 568],
  [390, 664],
  [390, 844],
] as const) {
  test(`the latest photo is one tap away at ${width} x ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("./");
    const shortcut = page.getByRole("link", { name: "Dernière photo" });
    await importPhotos(page, Array(3).fill(png));
    await expect(thumbnails(page)).toHaveCount(3);
    await expect(shortcut).toHaveCount(0); // among the first three
    await importPhotos(page, Array(6).fill(png));
    await expect(thumbnails(page)).toHaveCount(9);
    await take(page, "Voiture", "30 jours", jpeg);
    await page.reload();
    await expect(shortcut).toBeInViewport({ ratio: 1 });
    const hidden = await page.evaluate(() => {
      const box = (element: Element) => element.getBoundingClientRect();
      const link = box(document.querySelector("a.floating")!);
      return [...document.querySelectorAll(".badge, .countdown > *")].filter(
        (element) => {
          const { top, bottom, left, right } = box(element);
          return (
            bottom > link.top &&
            top < link.bottom &&
            right > link.left &&
            left < link.right
          );
        },
      ).length;
    });
    expect(hidden).toBe(0);
    await shortcut.click();
    await expect(page.getByRole("button", { name: "Voiture" })).toBeVisible();
  });
}

test("an album reminder lies below the first photo", async ({ page }) => {
  await page.clock.install();
  await createAlbum(page, "Vacances", "1 semaine");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.clock.fastForward(5 * DAY);
  await page.goto("./#/");
  await page.reload();
  const reminder = page.getByRole("region", { name: "Album bientôt effacé" });
  // Without a quick photo, above the text.
  const message = page.getByText("Aucune photo rapide");
  await expect(message).toBeVisible();
  expect((await reminder.boundingBox())!.y).toBeLessThan(
    (await message.boundingBox())!.y,
  );
  for (let i = 0; i < 3; i++) await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(3);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const [first, second] = await boxes(page);
    const { y, height } = (await reminder.boundingBox())!;
    expect(y).toBeGreaterThanOrEqual(first!.y + first!.height);
    if (width === 390) expect(second!.y).toBeGreaterThanOrEqual(y + height);
  }
});

test("a note keeps to two lines on the first photo", async ({ page }) => {
  await page.goto("./");
  await takeQuickPhoto(page);
  await thumbnails(page).click();
  await setNote(page, "Ajouter une note", "Troisième à droite. ".repeat(20));
  await page.getByRole("link", { name: "Fermer la photo" }).click();
  const note = page.locator(".note");
  await expect(note).toBeVisible();
  expect((await note.boundingBox())!.height).toBeLessThan(50);
});
