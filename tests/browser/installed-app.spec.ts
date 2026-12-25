import { readdirSync, readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { startRelease } from "./release-server.ts";
import {
  completeIntro,
  createAlbum,
  importPhotos,
  jpeg,
  png,
  setNote,
  takePhoto,
  test,
  thumbnails,
} from "./helpers.ts";

test("every built file is available offline", () => {
  const worker = readFileSync("dist/sw.js", "utf8");
  const list = /const ASSETS = \[(.*?)\]/s.exec(worker)![1]!;
  const listed = [...list.matchAll(/"\.\/(.*?)"/g)].map(([, name]) => name);
  const built = readdirSync("dist", { recursive: true, encoding: "utf8" })
    .filter((name) => name !== "sw.js" && !name.startsWith("."))
    .map((name) => (name === "index.html" ? "" : name));
  expect(listed.sort()).toEqual(built.sort());
});

test.describe("service worker", () => {
  // Each release has its own origin, hence its own introduction.
  test.use({ introSeen: false });
  let release: Awaited<ReturnType<typeof startRelease>>;
  test.beforeEach(async () => {
    release = await startRelease();
  });
  test.afterEach(() => release.close());

  test("restarts offline and saves a photo", async ({ page, context }) => {
    await page.goto(release.url);
    await completeIntro(page);
    await release.installed(page);
    await page.close();
    release.mode = "offline";
    const reopened = await context.newPage();
    await reopened.goto(release.url);
    await takePhoto(reopened);
    await expect(thumbnails(reopened)).toHaveCount(1);
    await reopened.reload();
    await expect(thumbnails(reopened)).toHaveCount(1);
    await reopened.getByRole("link", { name: "Aide" }).click();
    await reopened.reload();
    await expect(
      reopened.getByRole("heading", { name: "Le principe" }),
    ).toBeVisible();
  });

  test("opens the cached copy after 1 second on a stalled network", async ({
    page,
  }) => {
    await page.goto(release.url);
    await completeIntro(page);
    await release.installed(page);
    release.mode = "stalled";
    const start = Date.now();
    await page.reload({ waitUntil: "commit" });
    await expect(page.getByText("Prends ta première photo")).toBeVisible();
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThan(900);
    // One timeout for the page, one for the files it requests together.
    expect(elapsed).toBeLessThan(4000);
  });

  test("runs a new version on the next launch, never while open", async ({
    page,
    context,
  }) => {
    await page.goto(release.url);
    await completeIntro(page);
    await page.goto(`${release.url}#/settings`);
    await expect(
      page.getByText(`Lumos, version ${release.version}`),
    ).toBeVisible();
    await release.installed(page);
    await page.goto(`${release.url}#/`);
    await takePhoto(page);
    await expect(thumbnails(page)).toHaveCount(1);

    let loads = 0;
    page.on("load", () => loads++);
    release.version++;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      const changed = new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve),
      );
      await registration.update();
      await changed;
    });
    // The open page keeps working under the new worker.
    await takePhoto(page);
    await expect(thumbnails(page)).toHaveCount(2);
    expect(loads).toBe(0);
    await page.close();

    const reopened = await context.newPage();
    await reopened.goto(`${release.url}#/settings`);
    await expect(
      reopened.getByText(`Lumos, version ${release.version}`),
    ).toBeVisible();
    await reopened.goto(`${release.url}#/`);
    await expect(thumbnails(reopened)).toHaveCount(2);
  });

  test("deletes only the outdated Lumos caches", async ({ page }) => {
    await page.goto(`${release.url}logo.svg`);
    await page.evaluate(async () => {
      for (const name of ["lumos-shell-1.0.10", "lumos-v1", "respire-v28"]) {
        await caches.open(name);
      }
    });
    await page.goto(release.url);
    await release.installed(page);
    await expect
      .poll(() => page.evaluate(() => caches.keys()))
      .toEqual(
        expect.arrayContaining(["respire-v28", `lumos-v${release.version}`]),
      );
    await expect
      .poll(() => page.evaluate(async () => (await caches.keys()).length))
      .toBe(2);
  });
});

test("the default duration applies to new photos only", async ({ page }) => {
  await page.goto("./");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveCount(1);
  await page.goto("./#/settings");
  await expect(page.getByRole("radio", { name: "3 jours" })).toBeChecked();
  await page.getByRole("radio", { name: "1 heure" }).check();
  await page.goto("./#/");
  await takePhoto(page);
  await expect(thumbnails(page)).toHaveText(["1 h", "3 j"]);
  await page.goto("./#/settings");
  await page.reload();
  await expect(page.getByRole("radio", { name: "1 heure" })).toBeChecked();
});

for (const granted of [true, false]) {
  test(`shows no protection status when it is ${granted}`, async ({ page }) => {
    await page.addInitScript((value) => {
      StorageManager.prototype.persist = async () => value;
      StorageManager.prototype.persisted = async () => value;
    }, granted);
    await page.goto("./#/settings");
    // The same text in both cases.
    await expect(
      page.getByRole("region", { name: "Confidentialité" }),
    ).toHaveText(
      /^Confidentialité\s*Uniquement sur cet appareil\s*Tes photos et tes notes restent ici, sauf si tu les partages toi-même\. Lumos n’a ni serveur, ni compte, ni suivi\.\s*$/,
    );
    await expect(page.getByText(/protégé/i)).toHaveCount(0);
    await page.goto("./#/");
    await takePhoto(page);
    await expect(thumbnails(page)).toHaveCount(1);
  });
}

test("a default duration that cannot be saved is not selected", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (args[1] === "quickDuration") {
        throw new DOMException("full", "QuotaExceededError");
      }
      return put.apply(this, args);
    };
  });
  await page.goto("./#/settings");
  await page.getByRole("radio", { name: "7 jours" }).click();
  await expect(page.getByRole("status")).toContainText("stockage est plein");
  await expect(page.getByRole("radio", { name: "3 jours" })).toBeChecked();
});

test.describe("before the first opening", () => {
  test.use({ introSeen: false });

  test("blocked storage disables the camera", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("denied", "SecurityError");
      };
    });
    await page.goto("./");
    await expect(page.getByRole("alert")).toContainText(
      "ne peut enregistrer aucune photo",
    );
    await expect(page.getByLabel("Prendre une photo")).toBeDisabled();
    await expect(page.getByLabel("Importer des photos")).toBeDisabled();
  });

  test("an old open tab is reported, then the upgrade erases its library", async ({
    page,
    context,
  }) => {
    await page.goto("./logo.svg");
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const request = indexedDB.open("lumos", 1);
          request.onupgradeneeded = () => {
            const store = request.result.createObjectStore("photos");
            store.put({ note: "old" }, "a");
          };
          request.onsuccess = () => resolve();
        }),
    );
    const app = await context.newPage();
    await app.goto("./");
    await expect(app.getByRole("alert")).toContainText(
      "Ferme les autres onglets",
    );
    await expect(app.getByLabel("Prendre une photo")).toBeDisabled();
    await page.close();
    await expect(app.getByRole("button", { name: "Continuer" })).toBeVisible();
    await completeIntro(app);
    await takePhoto(app);
    await expect(thumbnails(app)).toHaveCount(1);
  });
});

test("nothing leaves the origin", async ({ page, context }) => {
  const requested = new Set<string>();
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol !== "blob:") requested.add(url.origin);
  });
  await createAlbum(page, "Studio");
  await importPhotos(page, [png, jpeg]);
  await expect(thumbnails(page)).toHaveCount(2);
  await thumbnails(page).first().click();
  await setNote(page, "Ajouter une note", "Rayure");
  await page.goto("./#/search/rayure");
  await thumbnails(page).click();
  await page.getByRole("button", { name: "Supprimer" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Supprimer" })
    .click();
  await expect(page.getByText("Aucune photo trouvée")).toBeVisible();
  expect([...requested]).toEqual([new URL(page.url()).origin]);

  // And the policy blocks an attempt.
  const blocked = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        addEventListener("securitypolicyviolation", (event) =>
          resolve(event.effectiveDirective),
        );
        fetch("https://example.invalid/").catch(() => {});
      }),
  );
  expect(blocked).toBe("connect-src");
});
