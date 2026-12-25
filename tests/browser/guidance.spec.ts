import { expect, type Page } from "@playwright/test";
import {
  completeIntro,
  countStored,
  createAlbum,
  iPhone,
  png,
  importPhotos,
  takePhoto,
  test,
  thumbnails,
} from "./helpers.ts";

const android =
  "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36";

const title = (page: Page) => page.getByRole("heading", { level: 1 });
const next = (page: Page) =>
  page.getByRole("button", { name: "Continuer", exact: true });
const markInstalled = (page: Page) =>
  page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );

/** Removes what a library written before version 3 does not have. */
const forgetIntro = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open("lumos");
        request.onsuccess = () => {
          const tx = request.result.transaction("settings", "readwrite");
          tx.objectStore("settings").delete("introSeen");
          tx.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );

test.describe("first opening", () => {
  test.use({ introSeen: false });

  test.describe("on iPhone", () => {
    test.use({ userAgent: iPhone });

    test("Safari presents the concept, privacy, then installation", async ({
      page,
      context,
    }) => {
      await page.goto("./");
      await expect(title(page)).toHaveText(/s’effacent toutes seules/);
      await next(page).click();
      await expect(title(page)).toHaveText("Tes photos restent sur ton iPhone");
      await next(page).click();
      await expect(title(page)).toHaveText(/écran d’accueil/);
      await expect(page.getByRole("listitem")).toHaveText([
        /Partager/,
        /Sur l’écran d’accueil/,
        /Ajouter/,
      ]);
      await expect(page.getByText("son propre stockage")).toBeVisible();

      // Leaving at this point to install does not complete the introduction.
      const later = await context.newPage();
      await later.goto("./");
      await expect(title(later)).toHaveText(/s’effacent toutes seules/);
      await later.close();

      await page.getByRole("button", { name: "Continuer dans Safari" }).click();
      await expect(title(page)).toHaveText("Photos");
      await takePhoto(page);
      await expect(thumbnails(page)).toHaveCount(1);
    });

    test("the installed app shows one welcome screen", async ({ page }) => {
      await markInstalled(page);
      await page.goto("./");
      await expect(title(page)).toHaveText("Bienvenue dans Lumos");
      for (const text of [
        "Photo rapide",
        "Album",
        "Tout s’efface",
        "Uniquement sur cet iPhone",
      ]) {
        await expect(page.getByText(text, { exact: true })).toBeVisible();
      }
      await expect(page.getByText("écran d’accueil")).toHaveCount(0);
      await page.getByRole("button", { name: "Commencer" }).click();
      await expect(title(page)).toHaveText("Photos");
    });
  });

  test("a computer is not offered the installation", async ({ page }) => {
    await page.goto("./#/intro/install"); // an address meant for a phone
    await expect(title(page)).toHaveText(/s’effacent toutes seules/);
    await next(page).click();
    await expect(title(page)).toHaveText("Tes photos restent sur ton appareil");
    await page.getByRole("button", { name: "Commencer" }).click();
    await expect(title(page)).toHaveText("Photos");
  });

  test("a completed introduction does not come back", async ({
    page,
    context,
  }) => {
    await page.goto("./#/albums");
    await completeIntro(page);
    await page.close();
    const reopened = await context.newPage();
    await reopened.goto("./");
    await expect(title(reopened)).toHaveText("Photos");
    await expect(reopened.getByText("Prends ta première photo")).toBeVisible();
  });

  test("a reload comes back to the same step", async ({ page }) => {
    await page.goto("./");
    await next(page).click();
    await expect(title(page)).toHaveText(/^Tes photos restent/);
    await page.reload();
    await expect(title(page)).toHaveText(/^Tes photos restent/);
  });
});

for (const content of ["photo", "album"]) {
  test(`an update skips the introduction when a ${content} exists`, async ({
    page,
  }) => {
    if (content === "album") await createAlbum(page, "Studio");
    else {
      await page.goto("./");
      await takePhoto(page);
      await expect(thumbnails(page)).toHaveCount(1);
    }
    const before = await countStored(page);
    await forgetIntro(page);
    await page.goto("./#/");
    await page.reload();
    await expect(title(page)).toHaveText("Photos");
    expect(await countStored(page)).toEqual(before);

    // Emptying the library must not interrupt the user with the introduction.
    if (content === "photo") {
      await thumbnails(page).click();
      await page.getByRole("button", { name: "Supprimer" }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Supprimer" })
        .click();
      await expect(page.getByText("Prends ta première photo")).toBeVisible();
    }
  });
}

test("the introduction can be seen again from the help", async ({ page }) => {
  await createAlbum(page, "Studio");
  await importPhotos(page, png);
  await expect(thumbnails(page)).toHaveCount(1);
  const before = await countStored(page);
  await page.goto("./#/help");
  await page.getByRole("link", { name: "Revoir l’introduction" }).click();
  await expect(title(page)).toHaveText(/s’effacent toutes seules/);
  await completeIntro(page);
  await expect(page).toHaveURL(/#\/$/);
  expect(await countStored(page)).toEqual(before);
});

test("the help opens from Photos and Albums and survives a reload", async ({
  page,
}) => {
  for (const screen of ["./#/", "./#/albums"]) {
    await page.goto(screen);
    await page.getByRole("link", { name: "Aide" }).click();
    await expect(title(page)).toHaveText("Aide");
    await page.reload();
    await expect(title(page)).toHaveText("Aide");
  }
  const limits = page.getByRole("group").filter({ hasText: "presque plein" });
  await expect(limits).toContainText("peut alors effacer les données");
  await expect(limits).toContainText("Pense à exporter");
});

for (const [device, userAgent, statement] of [
  ["an iPhone", iPhone, "Uniquement sur cet iPhone"],
  ["an Android phone", android, "Uniquement sur cet appareil"],
  ["a computer", undefined, "Uniquement sur cet appareil"],
] as const) {
  test.describe(`on ${device}`, () => {
    if (userAgent) test.use({ userAgent });

    test("the padlock statement names the right device", async ({ page }) => {
      for (const screen of ["./#/", "./#/settings", "./#/help"]) {
        await page.goto(screen);
        await expect(page.getByText(statement)).toBeVisible();
        if (device !== "an iPhone") {
          await expect(page.getByText("iPhone")).toHaveCount(0);
        }
      }
    });

    test("the settings lead to the installation on a phone only", async ({
      page,
    }) => {
      await page.goto("./#/settings");
      await expect(
        page.getByRole("link", { name: "Comment marche Lumos" }),
      ).toBeVisible();
      const entry = page.getByRole("link", { name: /^Installer/ });
      if (device === "a computer") {
        await expect(entry).toHaveCount(0);
        return;
      }
      await entry.click();
      await expect(title(page)).toHaveText(/écran d’accueil/);
      await completeIntro(page);

      await markInstalled(page);
      await page.goto("./#/settings");
      await page.reload();
      await expect(
        page.getByRole("link", { name: "Comment marche Lumos" }),
      ).toBeVisible();
      await expect(entry).toHaveCount(0);
    });
  });
}

test("no screen breaks the content security policy", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = globalThis as unknown as { violations: string[] };
    seen.violations = [];
    addEventListener("securitypolicyviolation", (event) =>
      seen.violations.push(event.violatedDirective),
    );
  });
  await page.goto("./");
  for (const [screen, illustrated] of [
    ["#/", true],
    ["#/albums", true],
    ["#/intro/concept", true],
    ["#/intro/privacy", true],
    ["#/settings", false],
    ["#/help", false],
  ] as const) {
    await page.goto(`./${screen}`);
    await expect(title(page)).toBeVisible();
    if (illustrated) {
      const drawing = page.locator("main svg:not([viewBox='0 0 24 24'])");
      await expect(drawing.first()).toBeVisible();
    }
  }
  expect(
    await page.evaluate(
      () => (globalThis as unknown as { violations: string[] }).violations,
    ),
  ).toEqual([]);
});
