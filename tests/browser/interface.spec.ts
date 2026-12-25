import { expect, test } from "@playwright/test";
import {
  createAlbum,
  importPhotos,
  jpeg,
  png,
  setNote,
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
      await page.goto("./");
      await expect(page.getByText("Aucune photo rapide")).toBeVisible();
      await check("empty");
      await importPhotos(page, [png, jpeg, jpeg]);
      await expect(thumbnails(page)).toHaveCount(3);
      await check("photos");
      await createAlbum(page, longName);
      await importPhotos(page, [jpeg, png]);
      await expect(thumbnails(page)).toHaveCount(2);
      await check("album");
      await page.getByRole("button", { name: "Modifier l’album" }).click();
      await check("album-form");
      await page.getByRole("button", { name: "Fermer" }).click();
      await thumbnails(page).first().click();
      await setNote(page, "Ajouter une note", `${longName}\nRayure`);
      await expect(page.getByRole("img")).toBeVisible();
      await check("photo");
      await page.goto("./#/albums");
      await expect(page.getByRole("link", { name: longName })).toBeVisible();
      await check("albums");
      await page.goto("./#/settings");
      await expect(page.getByText("Lumos v")).toBeVisible();
      await check("settings");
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
