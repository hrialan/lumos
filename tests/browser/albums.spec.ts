import { utimesSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  countStored,
  createAlbum,
  importPhotos,
  jpeg,
  png,
  setNote,
  takePhoto,
  thumbnails,
} from "./helpers.ts";

const DAY = 86_400_000;

test("an inventory chains photos in capture order", async ({ page }) => {
  await createAlbum(page, "Rue Oberkampf");
  await takePhoto(page);
  for (const count of [1, 2]) {
    await expect(page.getByText(`${count} photo`)).toBeVisible();
    await expect(page.getByLabel("Photo suivante")).toHaveAttribute(
      "capture",
      "environment",
    );
    await takePhoto(page, "Photo suivante", count === 1 ? jpeg : png);
  }
  await expect(page.getByText("3 photos")).toBeVisible();
  await expect(thumbnails(page)).toHaveCount(3);
  await thumbnails(page).nth(1).click();
  await expect(page.getByRole("img")).toHaveJSProperty("naturalWidth", 2172);
  await page.goto("./#/");
  await expect(page.getByText("Aucune photo rapide")).toBeVisible();
});

test("an older image comes first in an album", async ({ page }, testInfo) => {
  const old = testInfo.outputPath("old.jpg");
  writeFileSync(old, jpeg.buffer);
  const yesterday = new Date(Date.now() - DAY);
  utimesSync(old, yesterday, yesterday);
  await createAlbum(page, "Clio");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await importPhotos(page, old);
  await expect(thumbnails(page)).toHaveCount(2);
  await thumbnails(page).first().click();
  await expect(page.getByRole("img")).toHaveJSProperty("naturalWidth", 2172);
});

test("an album is created, renamed, extended and deleted", async ({ page }) => {
  await page.clock.install();
  await page.goto("./#/albums");
  await page.getByRole("button", { name: "Nouvel album" }).click();
  await expect(page.getByRole("radio", { name: "3 mois" })).toBeChecked();
  await page.getByLabel("Nom").fill("   ");
  await expect(
    page.getByRole("button", { name: "Créer l’album" }),
  ).toBeDisabled();
  await page.getByLabel("Nom").press("Enter");
  expect((await countStored(page)).albums).toBe(0);
  await page.getByRole("button", { name: "Fermer" }).click();

  await createAlbum(page, "Studio");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.clock.fastForward(60 * DAY);
  await page.reload();
  await page.getByRole("button", { name: "Modifier l’album" }).click();
  await expect(page.getByRole("radio", { name: "1 semaine" })).toBeDisabled();
  await expect(page.getByRole("radio", { name: "1 mois" })).toBeDisabled();
  await page.getByLabel("Nom").fill("Studio Lyon");
  await page.getByRole("radio", { name: "6 mois" }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("heading", { name: "Studio Lyon" }),
  ).toBeVisible();
  await thumbnails(page).click();
  await expect(page.getByText("Expire dans 120 j")).toBeVisible();
  await page.getByRole("link", { name: "Fermer la photo" }).click();

  await page.getByRole("button", { name: "Supprimer l’album" }).click();
  await page.getByRole("button", { name: "Annuler" }).click();
  expect((await countStored(page)).albums).toBe(1);
  await page.getByRole("button", { name: "Supprimer l’album" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(page.getByText("Aucun album")).toBeVisible();
  expect(await countStored(page)).toEqual({
    photos: 0,
    originals: 0,
    albums: 0,
  });
});

test("a moved photo takes the deadline of its destination", async ({
  page,
}) => {
  await createAlbum(page, "Studio");
  await createAlbum(page, "Garage", "1 semaine");
  await page.goto("./#/");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1); // saved
  const move = async (from: string, to: string, remaining: string) => {
    await page.goto(from);
    await thumbnails(page).click();
    await expect(page.getByText(remaining)).toBeVisible();
    await page.getByRole("button", { name: "Déplacer" }).click();
    await page.getByRole("button", { name: to }).click();
    // Shown once the photo is stored in its destination.
    await expect(page.getByRole("status")).toContainText(`« ${to} »`);
    await expect(thumbnails(page)).toHaveCount(0);
  };
  const openAlbum = async (name: string) => {
    await page.goto("./#/albums");
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    return page.url();
  };
  await move("./#/", "Studio", "Expire dans 3 j");
  await move(await openAlbum("Studio"), "Garage", "Expire dans 90 j");
  await move(await openAlbum("Garage"), "Photos rapides", "Expire dans 7 j");
  await page.goto("./#/");
  await expect(thumbnails(page)).toHaveText("3 j");
});

test("search finds photos everywhere without accents", async ({ page }) => {
  await createAlbum(page, "Travail");
  await importPhotos(page, [png, jpeg]);
  await thumbnails(page).first().click();
  await setNote(page, "Ajouter une note", "Clés du bureau");
  await page.goto("./#/");
  await page.getByRole("link", { name: "Rechercher" }).click();
  const field = page.getByRole("searchbox");
  await expect(field).toBeFocused();
  await field.pressSequentially("cles bureau");
  await expect(thumbnails(page)).toHaveCount(1);
  await expect(page.getByRole("listitem")).toContainText("Travail");
  await field.fill("cles garage");
  await expect(page.getByText("Aucune photo trouvée")).toBeVisible();
  await field.fill("travail");
  await expect(thumbnails(page)).toHaveCount(2);
  await thumbnails(page).first().click();
  await page.getByRole("link", { name: "Fermer la photo" }).click();
  await expect(field).toHaveValue("travail");
});

test("a reminder appears 3 days before a filled album expires", async ({
  page,
}) => {
  await page.clock.install();
  await createAlbum(page, "Vide", "1 semaine");
  await createAlbum(page, "Studio", "1 semaine");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  const reminder = page.getByRole("region", { name: "Album bientôt supprimé" });

  await page.clock.fastForward(4 * DAY - 600_000);
  await page.goto("./#/");
  await page.reload();
  await expect(page.getByText("Aucune photo rapide")).toBeVisible();
  await expect(reminder).toHaveCount(0);

  await page.clock.fastForward(600_000);
  await expect(reminder).toHaveCount(1);
  await expect(reminder).toContainText("Studio");
  await reminder.getByRole("button", { name: "Exporter" }).click();
  await expect(
    page.getByRole("heading", { name: "Exporter l’album" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fermer" }).click();
  await reminder.getByRole("button", { name: "Changer la durée" }).click();
  await page.getByRole("radio", { name: "1 mois" }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(reminder).toHaveCount(0);
});
