import { expect } from "@playwright/test";
import {
  broken,
  countStored,
  importPhotos,
  jpeg,
  png,
  setNote,
  takePhoto,
  test,
  thumbnails,
} from "./helpers.ts";

const HOUR = 3_600_000;

test("takes a quick photo with the system camera", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByText("Prends ta première photo")).toBeVisible();
  const camera = page.getByLabel("Prendre une photo");
  await expect(camera).toHaveAttribute("capture", "environment");
  await expect(camera).not.toHaveAttribute("multiple");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await expect(thumbnails(page)).toHaveText("3 j");
});

test("a cancelled camera changes nothing", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel("Prendre une photo").dispatchEvent("cancel");
  await takePhoto(page, "Prendre une photo", []);
  await expect(page.getByText("Prends ta première photo")).toBeVisible();
  await expect(page.getByRole("status")).toBeEmpty();
});

test("a partial import keeps the readable images", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [png, jpeg, broken, png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(4);
  await expect(page.getByRole("status")).toHaveText(
    "1 image n’a pas pu être ajoutée.",
  );
});

test("a full storage leaves no partial photo", async ({ page }) => {
  await page.addInitScript(() => {
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "originals") {
        throw new DOMException("full", "QuotaExceededError");
      }
      return add.apply(this, args);
    };
  });
  await page.goto("./");
  await takePhoto(page);
  await expect(page.getByRole("status")).toContainText("stockage est plein");
  await expect(thumbnails(page)).toHaveCount(0);
  expect(await countStored(page)).toMatchObject({ photos: 0, originals: 0 });
});

test("an expired photo disappears within a minute", async ({ page }) => {
  await page.clock.install();
  await page.goto("./#/settings");
  await page.getByRole("radio", { name: "1 heure" }).check();
  await page.goto("./#/");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveText("1 h");
  await page.clock.fastForward(HOUR - 60_000);
  await page.clock.runFor(30_000);
  await expect(thumbnails(page)).toHaveText("1 min");
  await page.clock.runFor(60_000);
  await expect(thumbnails(page)).toHaveCount(0);
  await expect
    .poll(() => countStored(page))
    .toMatchObject({ photos: 0, originals: 0 });
});

test("a photo expired while closed never shows again", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.close();
  const reopened = await context.newPage();
  await reopened.clock.install({ time: Date.now() + 72 * HOUR + 1000 });
  await reopened.addInitScript(() => {
    const seen = globalThis as unknown as { shown: boolean };
    seen.shown = false;
    new MutationObserver(() => {
      if (document.querySelector('a[aria-label^="Photo du"]')) {
        seen.shown = true;
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await reopened.goto("./");
  await expect(reopened.getByText("Prends ta première photo")).toBeVisible();
  expect(await reopened.evaluate("shown")).toBe(false);
  expect(await countStored(reopened)).toMatchObject({
    photos: 0,
    originals: 0,
  });
});

test("the full-screen photo offers every action", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(2);
  await thumbnails(page).first().click();

  // The original, not the thumbnail, without cropping.
  const image = page.getByRole("img", { name: "Photo sans note" });
  await expect(image).toHaveJSProperty("naturalWidth", 2172);
  await expect(image).toHaveCSS("object-fit", "contain");

  const width = (await image.boundingBox())!.width;
  await page.getByRole("button", { name: "Zoom" }).click();
  expect((await image.boundingBox())!.width).toBeCloseTo(width * 3, 0);
  await page.getByRole("button", { name: "Zoom" }).click();

  await page.getByRole("button", { name: "Photo suivante" }).click();
  await expect(image).toHaveJSProperty("naturalWidth", 192);
  await expect(
    page.getByRole("button", { name: "Photo suivante" }),
  ).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(image).toHaveJSProperty("naturalWidth", 2172);

  await setNote(page, "Ajouter une note", "Rayure porte d'entrée");
  await page.reload();
  await expect(page.getByText("Rayure porte d'entrée")).toBeVisible();
  await setNote(page, "Rayure porte d'entrée", "");
  await expect(page.getByText("Ajouter une note")).toBeVisible();

  await page.getByRole("button", { name: "Durée" }).click();
  await page.getByRole("radio", { name: "7 jours" }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("S’efface dans 7 jours")).toBeVisible();

  await page.getByRole("button", { name: "Supprimer" }).click();
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await countStored(page)).toMatchObject({ photos: 2, originals: 2 });

  await page.getByRole("button", { name: "Supprimer" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(thumbnails(page)).toHaveCount(1);
  expect(await countStored(page)).toMatchObject({ photos: 1, originals: 1 });
});
