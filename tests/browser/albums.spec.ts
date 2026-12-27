import { utimesSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import {
  confirmPhoto,
  countStored,
  createAlbum,
  importPhotos,
  jpeg,
  png,
  openAlbumSheet,
  setNote,
  takePhoto,
  takeQuickPhoto,
  test,
  thumbnails,
} from "./helpers.ts";

const DAY = 86_400_000;

test("an inventory chains photos in capture order", async ({ page }) => {
  await createAlbum(page, "Rue Oberkampf");
  await takePhoto(page);
  const sheet = page.getByRole("dialog");
  await expect(sheet).toHaveAccessibleName("Photo enregistrée");
  await expect(page.getByLabel("Encore une photo")).toHaveAttribute(
    "capture",
    "environment",
  );
  await takePhoto(page, jpeg);
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");
  // Stored before the confirmation: iOS can discard the page meanwhile.
  expect(await countStored(page)).toMatchObject({ photos: 2, originals: 2 });
  await takePhoto(page, []); // a cancelled camera keeps the series
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");
  await takePhoto(page);
  await expect(sheet).toHaveAccessibleName("3 photos enregistrées");
  await confirmPhoto(page);
  await expect(page.getByText("3 photos")).toBeVisible();
  await expect(thumbnails(page)).toHaveCount(3);
  await thumbnails(page).nth(1).click();
  await expect(page.getByRole("img")).toHaveJSProperty("naturalWidth", 2172);
  await page.goto("./#/");
  await expect(page.getByText("Aucune photo rapide")).toBeVisible();
});

test("an empty album and a series both offer to import many photos", async ({
  page,
}) => {
  await createAlbum(page, "Studio");
  const choose = async (count: number) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByLabel("Importer plusieurs photos").click();
    expect((await chooser).isMultiple()).toBe(true);
    await (await chooser).setFiles(Array(count).fill(png));
  };
  await choose(3);
  await expect(thumbnails(page)).toHaveCount(3);
  await takePhoto(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  await choose(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(thumbnails(page)).toHaveCount(6);
});

test("an older image comes first in an album", async ({ page }, testInfo) => {
  const old = testInfo.outputPath("old.jpg");
  writeFileSync(old, jpeg.buffer);
  const yesterday = new Date(Date.now() - DAY);
  utimesSync(old, yesterday, yesterday);
  await createAlbum(page, "Clio");
  await takeQuickPhoto(page);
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
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.clock.fastForward(60 * DAY);
  await page.reload();
  await openAlbumSheet(page);
  await expect(page.getByRole("radio", { name: "1 semaine" })).toBeDisabled();
  await expect(page.getByRole("radio", { name: "1 mois" })).toBeDisabled();
  await page.getByLabel("Nom").fill("Studio Lyon");
  await page.getByRole("radio", { name: "6 mois" }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(
    page.getByRole("heading", { name: "Studio Lyon" }),
  ).toBeVisible();
  await thumbnails(page).click();
  await expect(page.getByText("120 jours", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByRole("link", { name: "Fermer la photo" }).click();

  await openAlbumSheet(page);
  await page
    .getByRole("button", { name: "Supprimer l’album", exact: true })
    .click();
  await page.getByRole("button", { name: "Annuler" }).click();
  expect((await countStored(page)).albums).toBe(1);
  await openAlbumSheet(page);
  await page
    .getByRole("button", { name: "Supprimer l’album", exact: true })
    .click();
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
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1); // saved
  const move = async (from: string, to: string, remaining: string) => {
    await page.goto(from);
    await thumbnails(page).click();
    await expect(page.getByText(remaining, { exact: true })).toBeVisible();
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
  await move("./#/", "Studio", "3 jours");
  await move(await openAlbum("Studio"), "Garage", "90 jours");
  await move(await openAlbum("Garage"), "Photos rapides", "7 jours");
  await page.goto("./#/");
  await expect(thumbnails(page)).toHaveText(/3\sjours\s*$/);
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
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  const reminder = page.getByRole("region", { name: "Album bientôt effacé" });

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

test("a search entry appears when only albums hold photos", async ({
  page,
}) => {
  await createAlbum(page, "Travail");
  const entry = page.getByRole("link", { name: "Rechercher" });
  for (const screen of ["./#/", "./#/albums"]) {
    await page.goto(screen);
    await expect(page.getByRole("link", { name: "Aide" })).toBeVisible();
    await expect(entry).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Travail" }).click();
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  for (const screen of ["./#/", "./#/albums"]) {
    await page.goto(screen);
    await expect(entry).toBeVisible();
  }
});

test("an album card shows up to three photos", async ({ page }) => {
  for (const [name, files, shown] of [
    ["Vide", [], 0],
    ["Une", [png], 1],
    ["Quatre", [png, jpeg, png, jpeg], 3],
  ] as const) {
    await createAlbum(page, name);
    if (files.length) await importPhotos(page, [...files]);
    await expect(thumbnails(page)).toHaveCount(files.length);
    await page.goto("./#/albums");
    const album = page.getByRole("link", { name });
    await expect(album.locator("img")).toHaveCount(shown);
  }
});

test("notes are readable under the photos of an album", async ({ page }) => {
  const long = "Rayure sur toute la largeur de la porte. ".repeat(12).trim();
  await createAlbum(page, "Studio");
  await importPhotos(page, [png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(2);
  await thumbnails(page).first().click();
  await setNote(page, "Ajouter une note", "Fissure salon");
  await page.getByRole("link", { name: /^Photo suivante/ }).click();
  await setNote(page, "Ajouter une note", long);
  await page.getByRole("link", { name: "Fermer la photo" }).click();

  await expect(page.getByText("Fissure salon")).toBeVisible();
  const shortened = page.getByText(long);
  await expect(shortened).toBeVisible();
  // Two lines. WebKit does not count the hidden ones in scrollHeight.
  expect((await shortened.boundingBox())!.height).toBeLessThan(45);
  await thumbnails(page).last().click();
  const complete = page.getByRole("button", { name: long });
  await expect(complete).toBeVisible();
  // It is shortened, without pushing the actions out of the screen.
  for (const name of ["Partager", "Supprimer", "Zoom"]) {
    await expect(page.getByRole("button", { name })).toBeInViewport({
      ratio: 1,
    });
  }
});

test("the album that goes first comes first, with its reminder", async ({
  page,
}) => {
  await page.clock.install();
  await createAlbum(page, "Bail", "3 mois");
  await createAlbum(page, "Vacances", "1 semaine");
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await createAlbum(page, "Travaux", "1 an");
  await page.clock.fastForward(5 * DAY);
  await page.goto("./#/albums");
  await page.reload();
  const cards = page.getByRole("listitem");
  await expect(cards).toHaveText([
    /2\sjours\s*Vacances\s*1\sphoto/,
    /85\sjours\s*Bail\s*0\sphoto/,
    /360\sjours\s*Travaux/,
  ]);
  const reminder = page.getByRole("region", { name: "Album bientôt effacé" });
  await expect(reminder).toHaveCount(1);
  await expect(cards.first().locator(reminder)).toBeVisible();
  await reminder.getByRole("button", { name: "Exporter" }).click();
  await expect(
    page.getByRole("dialog", { name: "Exporter l’album" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fermer" }).click();
  await reminder.getByRole("button", { name: "Changer la durée" }).click();
  await page.getByRole("radio", { name: "6 mois" }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(reminder).toHaveCount(0);
  await expect(cards).toHaveText([/Bail/, /Vacances/, /Travaux/]);
});

test("the header of an album keeps the note of its first photo", async ({
  page,
}) => {
  await createAlbum(page, "Studio");
  await expect(page.getByText("Aucune photo dans cet album")).toBeVisible();
  await importPhotos(page, [png, jpeg]);
  await expect(page.getByText(/Les 2\sphotos s’effaceront le /)).toBeVisible();
  await thumbnails(page).first().click();
  await expect(page.getByText("Studio", { exact: true })).toBeVisible();
  await setNote(page, "Ajouter une note", "Entrée");
  await page.getByRole("link", { name: "Fermer la photo" }).click();
  await expect(thumbnails(page)).toHaveCount(2);
  await expect(page.getByText("Entrée", { exact: true })).toBeVisible();
});
