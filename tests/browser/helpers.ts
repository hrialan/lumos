import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

export const jpeg = {
  name: "hills.jpg",
  mimeType: "image/jpeg",
  buffer: readFileSync("public/hills.jpg"),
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

type Files = Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0];

export const thumbnails = (page: Page) =>
  page.getByRole("link", { name: /^Photo du/ });

/** Taps the camera button and accepts a photo in the system camera. */
export async function takePhoto(
  page: Page,
  label = "Prendre une photo",
  file: Files = png,
) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByLabel(label).click();
  await (await chooser).setFiles(file as never);
}

export async function importPhotos(page: Page, files: Files) {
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

export async function setNote(page: Page, current: string, note: string) {
  await page.getByRole("button", { name: current, exact: true }).click();
  await page.getByRole("textbox", { name: "Note" }).fill(note);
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
