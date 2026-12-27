// What a person does in a row, across several screens.
import { expect } from "@playwright/test";
import {
  confirmPhoto,
  countStored,
  createAlbum,
  importPhotos,
  jpeg,
  png,
  setNote,
  takePhoto,
  takeQuickPhoto,
  test,
  thumbnails,
} from "./helpers.ts";

test("a photo moves to an album created on the way", async ({ page }) => {
  await page.goto("./");
  await takeQuickPhoto(page);
  await thumbnails(page).first().click();
  await page.getByRole("button", { name: "Déplacer" }).click();
  await page.getByRole("button", { name: "Nouvel album" }).click();
  await page.getByLabel("Nom").fill("Garage");
  await page.getByRole("button", { name: "Créer l’album" }).click();
  await expect(page.locator(".toast")).toHaveText(
    /Photo déplacée dans «\s?Garage\s?»/,
  );
  await page.goto("./#/albums");
  await expect(page.getByRole("link", { name: /Garage/ })).toContainText(
    "1 photo",
  );
});

test("a missed photo is deleted without leaving the series", async ({
  page,
}) => {
  await page.goto("./");
  await takePhoto(page, jpeg);
  const sheet = page.getByRole("dialog", { name: /enregistrée/ });
  await expect(sheet).toHaveAccessibleName("Photo enregistrée");
  await takePhoto(page, png);
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");
  const missed = page.getByRole("button", { name: "Supprimer cette photo" });
  const confirmation = page.getByRole("dialog", { name: "Supprimer cette" });

  await missed.click();
  await confirmation.getByRole("button", { name: "Annuler" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");

  await missed.click();
  await confirmation.getByRole("button", { name: "Supprimer" }).click();
  await expect(sheet).toHaveAccessibleName("Photo enregistrée");
  // It did not expire.
  await expect(page.getByText("Une photo s’est effacée.")).toHaveCount(0);

  // The series goes on.
  await takePhoto(page, png);
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");
  await confirmPhoto(page);
  await expect(thumbnails(page)).toHaveCount(2);
  expect(await countStored(page)).toMatchObject({ photos: 2, originals: 2 });
});

test("deleting the only photo of a series closes the sheet", async ({
  page,
}) => {
  await page.goto("./");
  await takePhoto(page);
  await page.getByRole("button", { name: "Supprimer cette photo" }).click();
  await page
    .getByRole("dialog", { name: "Supprimer cette" })
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(thumbnails(page)).toHaveCount(0);
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
});

test("an import in an album shows its progress", async ({ page }) => {
  await createAlbum(page, "Garage");
  await page.evaluate(() => {
    const steps: string[] = [];
    Object.assign(globalThis, { steps });
    new MutationObserver(() => {
      const text = document.querySelector(".progress")?.textContent;
      if (text && steps.at(-1) !== text) steps.push(text);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await importPhotos(page, [jpeg, png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(3);
  await expect(page.locator(".progress")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (globalThis as unknown as { steps: string[] }).steps,
    ),
  ).toEqual(["1/3", "2/3", "3/3"]);
});

test("the search shows the note it has found", async ({ page }) => {
  await page.goto("./");
  await takeQuickPhoto(page);
  await thumbnails(page).first().click();
  await setNote(page, "Ajouter une note", "Parking B2");
  await page.goto("./#/search/b2");
  await expect(page.getByText("Parking B2")).toBeVisible();
});

test("the strip of a few photos is centred on each of them", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await importPhotos(page, [jpeg, png, jpeg]);
  await thumbnails(page).first().click();
  const links = page
    .getByRole("navigation", { name: "Photos voisines" })
    .getByRole("link");
  for (let i = 0; i < 3; i++) {
    await links.nth(i).click();
    await expect(links.nth(i)).toHaveAttribute("aria-current", "true");
    const first = (await links.first().boundingBox())!;
    const last = (await links.last().boundingBox())!;
    expect(first.x + last.x + last.width).toBeCloseTo(390, 0);
  }
});

test("iOS draws no dark square over a tapped control", async ({
  page,
  browserName,
}) => {
  await page.goto("./");
  const camera = page.getByLabel("Prendre une photo");
  // The input is on top of the round button.
  await expect(camera).toHaveCSS("border-radius", "999px");
  // Only WebKit on iOS has the property, and Chromium.
  if (browserName === "chromium")
    await expect(camera).toHaveCSS(
      "-webkit-tap-highlight-color",
      "rgba(0, 0, 0, 0)",
    );
});
