import { expect } from "@playwright/test";
import {
  confirmPhoto,
  createAlbum,
  firstScreen,
  importPhotos,
  jpeg,
  png,
  openAlbumSheet,
  setNote,
  takePhoto,
  test,
  thumbnails,
} from "./helpers.ts";

const longName = "Appartement-du-troisième-étage-rue-Oberkampf "
  .repeat(2)
  .trim();

const sizes = [
  { width: 320, height: 700 },
  { width: 390, height: 844 },
  { width: 390, height: 664, text: 200 },
  { width: 320, height: 700, text: 200 },
  { width: 844, height: 390 },
  { width: 1280, height: 700 },
];

for (const { width, height, text = 100 } of sizes) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`fits ${width} x ${height} in ${colorScheme} mode, text at ${text}%`, async ({
      page,
    }, testInfo) => {
      test.slow();
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.addInitScript((size) => {
        document.addEventListener("DOMContentLoaded", () => {
          document.documentElement.style.fontSize = `${size}%`;
        });
      }, text);
      const check = async (name: string) => {
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        expect(overflow, name).toBe(0);
        // The dialog can hide its own overflow.
        for (const dialog of await page.getByRole("dialog").all()) {
          expect(
            await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
            name,
          ).toBe(0);
        }
        // Text cut by the photo it is written on.
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll(".badge, .countdown b")]
            .filter((element) => {
              const box = element.getBoundingClientRect();
              const frame = element
                .closest("a, .cover")!
                .getBoundingClientRect();
              return box.right > frame.right + 1 || box.top < frame.top - 1;
            })
            .map((element) => element.textContent),
        );
        expect(cut, name).toEqual([]);
        const path = testInfo.outputPath(`${name}.png`);
        await page.screenshot({ path });
      };
      // The end of a scrolled page stays above the floating bar.
      const checkEnd = async (name: string) => {
        const measure = () => {
          scrollTo(0, document.body.scrollHeight);
          const fixed = (el: Element) =>
            !!el.closest("header, .bar") && !el.closest("dialog");
          const bottoms = [...document.querySelectorAll("main *")]
            .filter((el) => !fixed(el))
            .map((el) => el.getBoundingClientRect().bottom);
          const tops = [
            ...document.querySelectorAll(".bar :is(nav, .floating)"),
          ].map((el) => el.getBoundingClientRect().top);
          return Math.min(...tops) - Math.max(...bottoms);
        };
        // The shortcut comes back down once the page has scrolled.
        await expect
          .poll(() => page.evaluate(measure), { message: name })
          .toBeGreaterThan(0);
      };
      await page.goto("./");
      await expect(firstScreen(page)).toBeVisible();
      await check("empty");
      await checkEnd("empty");
      await takePhoto(page);
      await expect(
        page.getByRole("dialog", { name: "Photo enregistrée" }),
      ).toBeVisible();
      await check("saved");
      await confirmPhoto(page);
      await importPhotos(page, Array(11).fill(png));
      await expect(thumbnails(page)).toHaveCount(12);
      await check("photos");
      await checkEnd("photos");
      await createAlbum(page, longName);
      await check("empty-album");
      await checkEnd("empty-album");
      await takePhoto(page);
      await expect(
        page.getByRole("dialog", { name: "Photo enregistrée" }),
      ).toBeVisible();
      await takePhoto(page);
      await expect(
        page.getByRole("dialog", { name: "2 photos enregistrées" }),
      ).toBeVisible();
      await check("series");
      await confirmPhoto(page);
      await importPhotos(page, [jpeg, ...Array(9).fill(png)]);
      await expect(thumbnails(page)).toHaveCount(12);
      await check("album");
      await checkEnd("album");
      await openAlbumSheet(page);
      await check("album-form");
      await page.getByRole("button", { name: "Fermer" }).click();
      await page.evaluate(() => scrollTo(0, 0));
      await thumbnails(page).first().click();
      await setNote(page, "Ajouter une note", `${longName}\nRayure`);
      await expect(page.getByRole("img")).toBeVisible();
      await check("album-photo");
      await page.goto("./#/");
      await thumbnails(page).first().click();
      await expect(page.getByRole("img")).toBeVisible();
      await check("photo");
      await page.goto("./#/albums");
      await expect(page.getByRole("link", { name: longName })).toBeVisible();
      await check("albums");
      for (const name of ["Deux", "Trois", "Quatre"]) {
        await createAlbum(page, name);
      }
      await page.goto("./#/albums");
      await expect(page.getByRole("link", { name: "Quatre" })).toBeVisible();
      await checkEnd("albums");
      await page.goto("./#/settings");
      await expect(page.getByText("Lumos, version")).toBeVisible();
      await check("settings");
      await page.goto("./#/help");
      await expect(page.getByRole("heading", { name: "Aide" })).toBeVisible();
      await check("help");
      await page.goto("./#/search/a");
      await expect(page.getByRole("searchbox")).toBeVisible();
      await check("search");
      await page.goto("./#/intro/concept");
      for (const name of ["Des photos", "Tes photos"]) {
        await expect(page.getByRole("heading", { name })).toBeVisible();
        await check(`intro ${name}`);
        await page.getByRole("button", { name: /^Con|^Com/ }).click();
      }
    });
  }
}

test("keyboard focus is visible and returns after a sheet", async ({
  page,
  browserName,
}) => {
  await page.goto("./#/albums");
  const button = page.getByRole("button", { name: "Nouvel album" });
  // Safari needs Option to move the focus to links and buttons.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  for (let i = 0; i < 10; i++) {
    if (await button.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press(tab);
  }
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS("outline-style", "solid");
  await expect(button).toHaveCSS("outline-width", "3px");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("focus returns to the album button after a cancelled deletion", async ({
  page,
}) => {
  await createAlbum(page, "Studio");
  const button = page.getByRole("button", {
    name: "Modifier ou supprimer l’album",
  });
  // With the keyboard: Safari does not focus a clicked button.
  await button.press("Enter");
  await page
    .getByRole("button", { name: "Supprimer l’album", exact: true })
    .press("Enter");
  await page.getByRole("button", { name: "Annuler" }).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("reloading any screen returns to it", async ({ page }) => {
  await createAlbum(page, "Studio");
  await importPhotos(page, png);
  await expect(thumbnails(page)).toHaveCount(1);
  const album = page.url();
  await thumbnails(page).click();
  const photo = page.url();
  const screens = [
    ["./#/", page.getByText("Aucune photo rapide")],
    ["./#/albums", page.getByRole("link", { name: "Studio" })],
    [album, page.getByRole("heading", { name: "Studio" })],
    [photo, page.getByRole("link", { name: "Fermer la photo" })],
    ["./#/search/studio", page.getByText("1 photo", { exact: true })],
    ["./#/settings", page.getByRole("heading", { name: "Réglages" })],
    ["./#/help", page.getByRole("heading", { name: "Lire tes photos" })],
  ] as const;
  for (const [url, landmark] of screens) {
    await page.goto(url);
    await expect(landmark).toBeVisible();
    const before = page.url();
    await page.reload();
    await expect(landmark).toBeVisible();
    expect(page.url()).toBe(before);
  }
});

test("a missing photo or album is explained", async ({ page }) => {
  await page.goto("./#/photo/unknown");
  await expect(page.getByText("Cette photo n’existe plus")).toBeVisible();
  await page.goto("./#/album/unknown");
  await expect(page.getByText("Cet album n’existe plus")).toBeVisible();
});

test("the zoom opens on the centre of the photo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await importPhotos(page, jpeg);
  await thumbnails(page).click();
  const image = page.getByRole("img");
  await expect(image).toHaveJSProperty("naturalWidth", 2172);
  const centre = async () => {
    const { x, y, width, height } = (await image.boundingBox())!;
    return { x: x + width / 2, y: y + height / 2 };
  };
  const before = await centre();
  await page.getByRole("button", { name: "Zoom" }).click();
  await expect
    .poll(async () => {
      const { x, y } = await centre();
      return Math.max(Math.abs(x - before.x), Math.abs(y - before.y));
    })
    .toBeLessThan(2);
});

test("a failure is explained inside the open sheet", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, png);
  await thumbnails(page).click();
  await page.getByRole("button", { name: "Ajouter une note" }).click();
  await expect(page.getByRole("heading", { name: "Note" })).toBeFocused();
  await page.getByRole("textbox", { name: "Note" }).fill("B2");
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "stockage est plein",
  );
});

for (const width of [390, 1280]) {
  test(`empty screens and columns are centred at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const [screen, title] of [
      ["#/albums", "Aucun album"],
      ["#/search/rien", "Aucun résultat"],
      ["#/album/unknown", "Cet album n’existe plus"],
      ["#/photo/unknown", "Cette photo n’existe plus"],
    ] as const) {
      await page.goto(`./${screen}`);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      const offset = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const section = document.querySelector(".empty")!;
        const above =
          document.querySelector("h1:not(.visually-hidden)") ??
          document.querySelector("header");
        const bar = document.querySelector("nav");
        const top = above ? box(above).bottom : 0;
        const bottom = bar ? box(bar).top : innerHeight;
        const first = box(section.firstElementChild!).top;
        const last = box(section.lastElementChild!).bottom;
        return Math.abs((first + last) / 2 - (top + bottom) / 2);
      });
      expect(offset, title).toBeLessThan(16);
    }
    for (const screen of ["settings", "help"]) {
      await page.goto(`./#/${screen}`);
      const groups = page.locator(".groups");
      await expect(groups).toBeVisible();
      const { x, width: size } = (await groups.boundingBox())!;
      expect(x + size / 2, screen).toBeCloseTo(width / 2, 0);
    }
  });
}
