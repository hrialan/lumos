import { expect, type Page } from "@playwright/test";
import {
  broken,
  confirmPhoto,
  countStored,
  firstScreen,
  failWrites,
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

test("takes a quick photo with the system camera", async ({ page }) => {
  await page.goto("./");
  await expect(firstScreen(page)).toBeVisible();
  const camera = page.getByLabel("Prendre une photo");
  await expect(camera).toHaveAttribute("capture", "environment");
  await expect(camera).not.toHaveAttribute("multiple");
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await expect(thumbnails(page)).toHaveText(/^\s*S’efface dans\s*3\sjours\s*$/);
});

test("a cancelled camera changes nothing", async ({ page }) => {
  await page.goto("./");
  await page.getByLabel("Prendre une photo").dispatchEvent("cancel");
  await takePhoto(page, []);
  await expect(firstScreen(page)).toBeVisible();
  await expect(page.getByRole("status")).toBeEmpty();
});

test("a partial import keeps the readable images", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [png, jpeg, broken, png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(4);
  await expect(page.getByRole("status")).toHaveText(
    "4 photos ajoutées. 1 photo n’a pas pu être ajoutée.",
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
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveText(/1\sh\s*$/);
  await page.clock.fastForward(HOUR - 60_000);
  await page.clock.runFor(30_000);
  await expect(thumbnails(page)).toHaveText(/1\smin\s*$/);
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
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.close();
  const reopened = await context.newPage();
  await reopened.clock.install({ time: Date.now() + 72 * HOUR + 1000 });
  await reopened.addInitScript(() => {
    const seen = globalThis as unknown as { shown: boolean };
    seen.shown = false;
    new MutationObserver(() => {
      if (document.querySelector('a[aria-label*="photo du"]')) {
        seen.shown = true;
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await reopened.goto("./");
  await expect(firstScreen(reopened)).toBeVisible();
  expect(await reopened.evaluate("shown")).toBe(false);
  expect(await countStored(reopened)).toMatchObject({
    photos: 0,
    originals: 0,
  });
});

test("the full-screen photo offers every action", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [jpeg, png]);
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

  const next = page.getByRole("link", { name: /^Photo suivante/ });
  await next.click();
  await expect(image).toHaveJSProperty("naturalWidth", 192);
  await expect(next).toHaveCount(0);
  await page.keyboard.press("ArrowLeft");
  await expect(image).toHaveJSProperty("naturalWidth", 2172);

  await setNote(page, "Ajouter une note", "Rayure porte d'entrée");
  await page.reload();
  await expect(page.getByText("Rayure porte d'entrée")).toBeVisible();
  await setNote(page, "Rayure porte d'entrée", "");
  await expect(page.getByText("Ajouter une note")).toBeVisible();

  await page.getByRole("radio", { name: "7 jours" }).check();
  await expect(page.getByText("7 jours", { exact: true })).toBeVisible();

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

test.describe("confirmation of a quick photo", () => {
  test.use({ timezoneId: "Europe/Paris" });
  const sheet = (page: Page) =>
    page.getByRole("dialog", { name: "Photo enregistrée" });
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-25T14:20:00+01:00") });
    await page.goto("./");
    await takePhoto(page);
    await expect(sheet(page)).toBeVisible();
  });

  test("gives the exact date and applies another duration at once", async ({
    page,
  }) => {
    await expect(sheet(page)).toContainText(
      "Elle s’efface lundi 28 décembre à 14:20.",
    );
    await sheet(page).getByRole("radio", { name: "1 heure" }).check();
    await expect(sheet(page)).toContainText(
      "Elle s’efface aujourd’hui à 15:20.",
    );
    await confirmPhoto(page);
    await expect(thumbnails(page)).toHaveText(/1\sh\s*$/);
  });

  test("keeps the photo as it is when dismissed", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveCount(0);
    await expect(thumbnails(page)).toHaveText(
      /^\s*S’efface dans\s*3\sjours\s*$/,
    );
  });

  test("keeps the note, when confirmed and when dismissed", async ({
    page,
  }) => {
    await sheet(page).getByRole("textbox", { name: "Note" }).fill("Place 214");
    await confirmPhoto(page);
    await expect(thumbnails(page)).toContainText("Place 214");
    await takePhoto(page);
    await sheet(page).getByRole("textbox", { name: "Note" }).fill("Casier 38");
    await page.getByRole("button", { name: "Fermer" }).click();
    await expect(thumbnails(page).last()).toHaveAccessibleName(/Casier 38/);
  });
});

test("a series of quick photos shares one duration", async ({ page }) => {
  await page.goto("./");
  await takePhoto(page);
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox", { name: "Note" }).fill("Place 214");
  await sheet.getByRole("radio", { name: "7 jours" }).check();
  await takePhoto(page);
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");
  await expect(sheet.getByRole("radio", { name: "7 jours" })).toBeChecked();
  await expect(sheet.getByRole("textbox")).toHaveCount(0);
  await confirmPhoto(page);
  for (const index of [0, 1]) {
    await expect(thumbnails(page).nth(index)).toHaveAccessibleName(/7\sjours/);
  }
  await expect(thumbnails(page).first()).toHaveAccessibleName(/Place 214/);

  await takePhoto(page);
  await expect(sheet).toHaveAccessibleName("Photo enregistrée");
  await takePhoto(page);
  await expect(sheet).toHaveAccessibleName("2 photos enregistrées");
  await sheet.getByRole("radio", { name: "1 heure" }).check();
  await confirmPhoto(page);
  await expect(
    page.getByRole("link", { name: /S’efface dans 1\sheure/ }),
  ).toHaveCount(2);
});

test("an import is counted, without a confirmation", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [png, jpeg, png, jpeg, png]);
  await expect(page.getByRole("status")).toHaveText("5 photos ajoutées.");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(thumbnails(page)).toHaveCount(5);
});

test("a cancelled import closes the sheet and changes nothing", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  // The sheet stays as long as the picker has not answered.
  const chooser = page.waitForEvent("filechooser");
  await page.getByLabel("Importer des photos").click();
  await chooser;
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByLabel("Importer des photos")
    .dispatchEvent("cancel", { bubbles: true });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(firstScreen(page)).toBeVisible();
});

test("elapsed durations cannot be chosen", async ({ page }) => {
  await page.clock.install();
  await page.goto("./");
  await takeQuickPhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.clock.fastForward(48 * HOUR);
  await page.reload();
  await thumbnails(page).click();
  for (const name of ["1 heure, déjà écoulée", "1 jour, déjà écoulée"]) {
    await expect(page.getByRole("radio", { name })).toBeDisabled();
  }
  await expect(page.getByRole("radio", { name: "3 jours" })).toBeChecked();
  await page.getByRole("radio", { name: "7 jours" }).check();
  await expect(page.getByText("5 jours", { exact: true })).toBeVisible();
});

test("a duration that cannot be saved is not selected", async ({ page }) => {
  await page.goto("./");
  await takeQuickPhoto(page);
  await thumbnails(page).click();
  await failWrites(page);
  await page.getByRole("radio", { name: "7 jours" }).click();
  await expect(page.getByRole("status")).toContainText("stockage est plein");
  await expect(page.getByRole("radio", { name: "3 jours" })).toBeChecked();
});

test("a failed deletion shows the photo again", async ({ page }) => {
  await page.goto("./");
  await takeQuickPhoto(page);
  await thumbnails(page).click();
  const image = page.getByRole("img", { name: "Photo sans note" });
  await expect(image).toHaveJSProperty("complete", true);
  await page.evaluate(() => {
    IDBObjectStore.prototype.delete = () => {
      throw new DOMException("failed", "UnknownError");
    };
  });
  await page.getByRole("button", { name: "Supprimer" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(page.locator(".image canvas")).toHaveCount(36);
  await expect(image).toBeHidden();
  await expect(page.getByRole("status")).toContainText("a échoué");
  await expect(page.locator(".image canvas")).toHaveCount(0);
  await expect(image).toBeVisible();
  await expect(page.getByRole("button", { name: "Partager" })).toBeEnabled();
});

test("a deleted photo leaves the storage before its animation ends", async ({
  page,
}) => {
  await page.goto("./");
  await importPhotos(page, [jpeg, png]);
  await thumbnails(page).first().click();
  await expect(page.getByRole("img")).toHaveJSProperty("complete", true);
  // The animation never ends.
  await page.evaluate(() => {
    Object.defineProperty(Animation.prototype, "finished", {
      get: () => new Promise(() => {}),
    });
  });
  await page.getByRole("button", { name: "Supprimer" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(page.locator(".image canvas")).toHaveCount(36);
  await expect
    .poll(() => countStored(page))
    .toMatchObject({ photos: 1, originals: 1 });
  await expect(page.locator(".image canvas")).toHaveCount(36);
});

test.describe("while the original loads", () => {
  // It would answer in place of the test.
  test.use({ serviceWorkers: "block" });

  test("the thumbnail shows until the original is ready", async ({ page }) => {
    await page.goto("./");
    await importPhotos(page, [jpeg, jpeg]);
    await expect(thumbnails(page)).toHaveCount(2);
    // The original takes a while to load.
    let load = () => {};
    const loading = new Promise<void>((resolve) => (load = resolve));
    await page.route("**/slow", async (route) => {
      await loading;
      await route.fulfill({ contentType: "image/jpeg", body: jpeg.buffer });
    });
    await page.evaluate(() => {
      const { createObjectURL } = URL;
      URL.createObjectURL = (source) =>
        source instanceof File ? "slow" : createObjectURL.call(URL, source);
    });
    await thumbnails(page).first().click();
    const image = page.getByRole("img");
    await expect(image).toHaveCSS("opacity", "0");
    await expect(page.locator(".image img")).toHaveCount(2);
    load();
    await expect(image).toHaveCSS("opacity", "1");
    await expect(page.locator(".image img")).toHaveCount(1);
  });
});

test("arrow keys on the durations keep the same photo", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [jpeg, png]);
  await thumbnails(page).last().click();
  const address = page.url();
  await page.getByRole("radio", { name: "3 jours" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "1 jour" })).toBeChecked();
  expect(page.url()).toBe(address);
});

test("a note that cannot be saved does not lock the confirmation", async ({
  page,
}) => {
  await page.goto("./");
  await takePhoto(page);
  const sheet = page.getByRole("dialog", { name: "Photo enregistrée" });
  await sheet.getByRole("textbox", { name: "Note" }).fill("Place 12");
  await failWrites(page);
  await sheet.getByRole("button", { name: "Fermer" }).click();
  await expect(sheet.getByRole("alert")).toContainText("stockage est plein");
  await sheet.getByRole("button", { name: "Fermer" }).click();
  await expect(sheet).toHaveCount(0);
});

test("nothing covers the open photo", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [jpeg, png]);
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("./#/");
    await thumbnails(page).first().click();
    await expect(page.getByRole("img")).toHaveJSProperty("complete", true);
    const covering = await page.evaluate(() => {
      const box = (element: Element) => element.getBoundingClientRect();
      const image = box(document.querySelector(".image")!);
      return [...document.querySelectorAll("main :is(a, button, p, input)")]
        .filter((element) => {
          const { top, bottom, left, right } = box(element);
          return (
            bottom > image.top + 1 &&
            top < image.bottom - 1 &&
            right > image.left + 1 &&
            left < image.right - 1
          );
        })
        .map((element) => element.textContent);
    });
    expect(covering, `${viewport.width} px`).toEqual([]);
    expect(
      (await page.locator(".image").boundingBox())!.height,
    ).toBeGreaterThan(140);
  }
});

test("a swipe shows the neighbour", async ({ page }) => {
  await page.goto("./");
  await importPhotos(page, [jpeg, png]);
  await thumbnails(page).first().click();
  const image = page.getByRole("img");
  await expect(image).toHaveJSProperty("naturalWidth", 2172);
  await page.locator(".image").evaluate((element) => {
    const send = (type: string, clientX: number) => {
      const touch = { clientX, clientY: 200 };
      const event = new Event(type, { bubbles: true });
      Object.assign(event, {
        touches: type === "touchstart" ? [touch] : [],
        changedTouches: [touch],
      });
      element.dispatchEvent(event);
    };
    send("touchstart", 300);
    send("touchend", 100);
  });
  await expect(image).toHaveJSProperty("naturalWidth", 192);
});
