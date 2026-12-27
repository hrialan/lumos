import { expect, type Page } from "@playwright/test";
import {
  completeIntro,
  countStored,
  createAlbum,
  firstScreen,
  iPhone,
  png,
  importPhotos,
  takeQuickPhoto,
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
      await expect(title(page)).toHaveText("Tes photos restent sur cet iPhone");
      await next(page).click();
      await expect(title(page)).toHaveText(/écran d’accueil/);
      await expect(page.getByRole("listitem")).toHaveText([
        /Partager/,
        /Sur l’écran d’accueil/,
        /Ajouter/,
      ]);
      await expect(
        page.getByText("ne seront pas dans l’app installée"),
      ).toBeVisible();
      await expect(
        page.getByText("si tu n’ouvres pas Lumos pendant 7 jours"),
      ).toBeVisible();

      // Leaving at this point to install does not complete the introduction.
      const later = await context.newPage();
      await later.goto("./");
      await expect(title(later)).toHaveText(/s’effacent toutes seules/);
      await later.close();

      await page.getByRole("button", { name: "Continuer dans Safari" }).click();
      await expect(title(page)).toHaveText("Photos");
      await takeQuickPhoto(page);
      await expect(thumbnails(page)).toHaveCount(1);
    });

    test("the installed app shows one welcome screen", async ({ page }) => {
      await markInstalled(page);
      await page.goto("./");
      await expect(title(page)).toHaveText("Bienvenue dans Lumos");
      for (const text of [
        "Photo rapide",
        "Album",
        "Garder une photo",
        "Tes photos restent sur cet iPhone",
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
    await expect(title(page)).toHaveText("Tes photos restent sur cet appareil");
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
    await expect(firstScreen(reopened)).toBeVisible();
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
      await takeQuickPhoto(page);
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
      await expect(firstScreen(page)).toBeVisible();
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
});

for (const [device, userAgent, statement] of [
  ["an iPhone", iPhone, "Tes photos restent sur cet iPhone"],
  ["an Android phone", android, "Tes photos restent sur cet appareil"],
  ["a computer", undefined, "Tes photos restent sur cet appareil"],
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

    test("the first screen says what Lumos is for", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      await page.goto("./");
      await expect(firstScreen(page)).toBeVisible();
      for (const text of ["État des lieux", "Parking", "Casier"]) {
        await expect(page.getByText(text, { exact: true })).toBeVisible();
      }
      await expect(page.getByText("Code d’entrée")).toBeVisible();
      await expect(
        page.getByText(/Elle s’efface après\s+3\sjours/),
      ).toBeVisible();
      // The gallery was only checked on iOS.
      await expect(page.getByText(/galerie/)).toHaveCount(
        device === "an iPhone" ? 1 : 0,
      );
      for (const visible of [
        page.getByText(statement),
        page.locator("label.wide"),
        page.getByRole("link", { name: "Aide" }),
        page.getByRole("link", { name: "Réglages" }),
      ]) {
        await expect(visible).toBeInViewport({ ratio: 1 });
      }
      await page.goto("./#/settings");
      await page.getByRole("radio", { name: "7 jours" }).check();
      await page.goto("./#/");
      await expect(
        page.getByText(/Elle s’efface après\s+7\sjours/),
      ).toBeVisible();
    });

    test("the help is honest about the limits", async ({ page }) => {
      await page.goto("./#/help");
      for (const text of ["Le temps affiché", "La taille", "L’ordre"]) {
        await expect(page.getByText(text, { exact: true })).toBeVisible();
      }
      const answer = async (question: RegExp) => {
        const group = page.getByRole("group").filter({ hasText: question });
        await group.locator("summary").click();
        return group.locator("p");
      };
      await expect(await answer(/plus tôt/)).toHaveText(
        /peut effacer les données de Lumos si le stockage est presque plein\. Exporte/,
      );
      await expect(await answer(/récupérer/)).toBeVisible();
      await expect(await answer(/Quelqu’un d’autre/)).toContainText("l’ouvrir");
      await expect(await answer(/importe/)).toContainText(
        "reste dans ta galerie",
      );
      await expect(await answer(/rappel/)).toContainText("dans Lumos");
      const safari = page.getByText("pendant 7 jours");
      if (device !== "an iPhone") return expect(safari).toHaveCount(0);
      await expect(await answer(/Safari/)).toContainText("Installe l’app");
      await expect(safari).toBeVisible();
      await markInstalled(page);
      await page.reload();
      await expect(page.getByText("Le temps affiché")).toBeVisible();
      await expect(safari).toHaveCount(0);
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
      await expect(page.getByText("pendant 7 jours")).toHaveCount(
        device === "an iPhone" ? 1 : 0,
      );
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
      const drawing = page.locator(
        "main img, main svg:not([viewBox='0 0 24 24'], [width='0'])",
      );
      await expect(drawing.first()).toBeVisible();
    }
  }
  expect(
    await page.evaluate(
      () => (globalThis as unknown as { violations: string[] }).violations,
    ),
  ).toEqual([]);
});

test("the first screen starts an album and leads to the albums", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByRole("link", { name: "Voir les albums" }).click();
  await expect(page.getByText("Aucun album")).toBeVisible();
  await page.goto("./#/");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByRole("button", { name: "Nouvel album" }).click();
  await page.getByLabel("Nom").fill("Studio");
  await page.getByRole("button", { name: "Créer l’album" }).click();
  await expect(title(page)).toHaveText("Studio");
  // Lumos is not presented again.
  await page.goto("./#/");
  await expect(page.getByText("Aucune photo rapide")).toBeVisible();
  await expect(firstScreen(page)).toHaveCount(0);
});

const running = (page: Page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(({ playState }) => playState === "running").length,
  );

test("the drawing erases itself once, then stays still", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) {
      violations.push(message.text());
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(firstScreen(page)).toBeVisible();
  const start = Date.now();
  await expect(page.locator(".chalet canvas").first()).toBeAttached();
  expect(await running(page)).toBeGreaterThan(100);
  // Leaves time for the test itself within the limit of ten seconds.
  await expect(page.locator(".chalet canvas")).toHaveCount(0, {
    timeout: 10_000,
  });
  expect(Date.now() - start).toBeLessThan(10_000);
  expect(await running(page)).toBe(0);
  await expect(page.locator(".chalet picture")).toHaveCSS("opacity", "1");
  await page.goto("./#/help");
  await page.goto("./#/");
  await expect(firstScreen(page)).toBeVisible();
  await expect(page.getByRole("img")).toHaveCount(0); // decorative
  await expect(page.locator(".chalet canvas")).toHaveCount(0);
  expect(violations).toEqual([]);
});

test("the drawing is still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.locator(".chalet img")).toHaveJSProperty("complete", true);
  await expect(page.locator(".chalet img")).not.toHaveJSProperty(
    "naturalWidth",
    0,
  );
  expect(await running(page)).toBe(0);
  await expect(page.locator(".chalet canvas")).toHaveCount(0);
  await expect(page.getByText("3 mois")).toBeVisible();
});
