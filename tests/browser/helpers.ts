import { readFileSync } from "node:fs";
import { expect, test as base, type Page } from "@playwright/test";

export const jpeg = {
  name: "hills.jpg",
  mimeType: "image/jpeg",
  buffer: readFileSync("tests/fixtures/hills.jpg"),
};
export const png = {
  name: "icon.png",
  mimeType: "image/png",
  buffer: readFileSync("public/icon-192.png"),
};
export const broken = {
  name: "broken.jpg",
  mimeType: "image/jpeg",
  buffer: Buffer.from("not an image"),
};

export const iPhone =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";

/** Goes through the introduction, whatever its number of steps. */
export async function completeIntro(page: Page) {
  const heading = page.getByRole("heading", { level: 1 });
  for (;;) {
    const title = (await heading.textContent())!;
    if (title === "Photos") return;
    await page.getByRole("button", { name: /^(Continuer|Commencer)/ }).click();
    await expect(heading).not.toHaveText(title);
  }
}

/** Starts with the introduction completed, unless `introSeen` is false. */
export const test = base.extend<{ introSeen: boolean }>({
  introSeen: [true, { option: true }],
  context: async ({ context, introSeen }, use) => {
    if (introSeen) {
      // In its own page: the page of the test has not loaded anything yet.
      const page = await context.newPage();
      await page.goto("./");
      await completeIntro(page);
      await page.close();
    }
    await use(context);
  },
});

type Files = Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0];

/** The photos of the list on screen. */
export const thumbnails = (page: Page) =>
  page.getByRole("listitem").getByRole("link", { name: /photo du/i });

/** The empty Photos screen. */
export const firstScreen = (page: Page) =>
  page.getByRole("heading", { name: "Des photos qui s’effacent", level: 2 });

/** Closes the confirmation shown after a photo. */
export async function confirmPhoto(page: Page) {
  await page.getByRole("button", { name: "Terminer" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
}

/** Taps the camera button and accepts a photo in the system camera. */
export async function takePhoto(page: Page, file: Files = png) {
  const chooser = page.waitForEvent("filechooser");
  // The open confirmation chains the next photo.
  const more = page.getByLabel("Encore une photo");
  const camera = page.getByLabel(/Prendre (une|des) photo/);
  await ((await more.count()) ? more : camera).click();
  await (await chooser).setFiles(file as never);
}

/** Takes one photo, from the Photos screen or an album, and closes its confirmation. */
export async function takeQuickPhoto(page: Page, file: Files = png) {
  await takePhoto(page, file);
  await confirmPhoto(page);
}

export async function importPhotos(page: Page, files: Files) {
  // Behind the "+" button on Photos, directly in the bar of an album.
  if (!/#\/album\//.test(page.url())) {
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  }
  const chooser = page.waitForEvent("filechooser");
  await page.getByLabel("Importer des photos").click();
  await (await chooser).setFiles(files as never);
}

export async function createAlbum(
  page: Page,
  name: string,
  duration = "3 mois",
) {
  await page.goto("./#/albums");
  await page.getByRole("button", { name: "Nouvel album" }).click();
  await page.getByLabel("Nom").fill(name);
  await page.getByRole("radio", { name: duration }).check();
  await page.getByRole("button", { name: "Créer l’album" }).click();
  await page.getByRole("heading", { name, level: 1 }).waitFor();
}

export const openAlbumSheet = (page: Page) =>
  page.getByRole("button", { name: "Modifier ou supprimer l’album" }).click();

export async function setNote(page: Page, current: string, note: string) {
  await page.getByRole("button", { name: current, exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Note" })
    .fill(note);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
}

/** Number of records in each store, read directly from IndexedDB. */
export function countStored(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, number>>((resolve, reject) => {
        const request = indexedDB.open("lumos");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const names = ["photos", "originals", "albums"];
          const tx = request.result.transaction(names);
          const counts: Record<string, number> = {};
          for (const name of names) {
            const count = tx.objectStore(name).count();
            count.onsuccess = () => (counts[name] = count.result);
          }
          tx.oncomplete = () => {
            request.result.close();
            resolve(counts);
          };
        };
      }),
  );
}

/** From now on, every change fails as if the disk were full. */
export const failWrites = (page: Page) =>
  page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
