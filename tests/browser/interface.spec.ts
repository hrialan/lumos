import { expect } from "@playwright/test";
import {
  createAlbum,
  importPhotos,
  jpeg,
  png,
  openAlbumSheet,
  setNote,
  test,
  thumbnails,
} from "./helpers.ts";

const longName = "Appartement-du-troisième-étage-rue-Oberkampf "
  .repeat(2)
  .trim();

for (const width of [320, 390, 1280]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`fits ${width} px in ${colorScheme} mode`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 700 });
      await page.emulateMedia({ colorScheme });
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
        const path = testInfo.outputPath(`${name}.png`);
        await page.screenshot({ path });
      };
      // The end of a scrolled page stays above the floating bar.
      const checkEnd = async (name: string) => {
        const gap = await page.evaluate(() => {
          scrollTo(0, document.body.scrollHeight);
          const bottoms = [...document.querySelectorAll("main *")].map(
            (el) => el.getBoundingClientRect().bottom,
          );
          const tops = [...document.querySelectorAll("nav, .floating")].map(
            (el) => el.getBoundingClientRect().top,
          );
          return Math.min(...tops) - Math.max(...bottoms);
        });
        expect(gap, name).toBeGreaterThan(0);
      };
      await page.goto("./");
      await expect(page.getByText("Prends ta première photo")).toBeVisible();
      await check("empty");
      await importPhotos(page, Array(12).fill(png));
      await expect(thumbnails(page)).toHaveCount(12);
      await check("photos");
      await checkEnd("photos");
      await createAlbum(page, longName);
      await importPhotos(page, [jpeg, ...Array(11).fill(png)]);
      await expect(thumbnails(page)).toHaveCount(12);
      await check("album");
      await checkEnd("album");
      await openAlbumSheet(page);
      await check("album-form");
      await page.getByRole("button", { name: "Fermer" }).click();
      await thumbnails(page).first().click();
      await setNote(page, "Ajouter une note", `${longName}\nRayure`);
      await expect(page.getByRole("img")).toBeVisible();
      await check("photo");
      await page.goto("./#/albums");
      await expect(page.getByRole("link", { name: longName })).toBeVisible();
      await check("albums");
      for (const name of ["Deux", "Trois", "Quatre", "Cinq", "Six", "Sept"]) {
        await createAlbum(page, name);
      }
      await page.goto("./#/albums");
      await expect(page.getByRole("link", { name: "Sept" })).toBeVisible();
      await checkEnd("albums");
      await page.goto("./#/settings");
      await expect(page.getByText("Lumos, version")).toBeVisible();
      await check("settings");
      await page.goto("./#/help");
      await expect(page.getByRole("heading", { name: "Aide" })).toBeVisible();
      await check("help");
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
    ["./#/help", page.getByRole("heading", { name: "Le principe" })],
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
