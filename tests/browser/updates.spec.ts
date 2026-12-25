import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { baselineFiles } from "./baseline.ts";
import {
  checkForUpdate,
  independentlyBuiltRelease,
  releaseFiles,
  releaseVersion,
  serveReleases,
  waitForController,
} from "./releases.ts";
import { makeAlbum, samplePath } from "./storage-fixture.ts";

async function expectVersion(page: Page, version: string) {
  await page.locator("#settings").click();
  await expect(page.locator(".version-row")).toContainText(
    "Version " + version,
  );
  await page.locator("#close").click();
}

test("a profile upgrades from baseline through two builds and refreshes the same version", async ({
  page,
}) => {
  const first = await releaseFiles();
  const firstVersion = releaseVersion(first);
  const secondVersion = firstVersion === "1.0.900" ? "1.0.901" : "1.0.900";
  const second = await independentlyBuiltRelease(secondVersion);
  const server = await serveReleases(baselineFiles());
  try {
    await page.goto(server.url);
    await waitForController(page);
    await expect(page.getByText("Aucune photo")).toBeVisible();
    await page.locator("#files").setInputFiles(fileURLToPath(samplePath));
    await page.locator(".card").click();
    await page.locator("#title").fill("Conservée depuis la référence");
    await page.locator("#save").click();
    await expect(page.locator(".card")).toContainText(
      "Conservée depuis la référence",
    );

    const firstNavigation = page.waitForEvent("framenavigated");
    server.deploy(first);
    await checkForUpdate(page);
    await firstNavigation;
    await expect(page.locator('script[src*="/assets/"]')).toHaveCount(1);
    await expect(page.locator(".card")).toContainText(
      "Conservée depuis la référence",
    );
    await expectVersion(page, firstVersion);

    const secondNavigation = page.waitForEvent("framenavigated");
    server.deploy(second);
    await checkForUpdate(page);
    await secondNavigation;
    await expect(page.locator(".card")).toContainText(
      "Conservée depuis la référence",
    );
    await expectVersion(page, secondVersion);

    const before = await page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL,
    );
    await page.locator("#settings").click();
    const refresh = page.waitForEvent("framenavigated");
    await page.locator("#force-update").click();
    await refresh;
    await waitForController(page);
    const after = await page.evaluate(
      () => navigator.serviceWorker.controller?.scriptURL,
    );
    expect(after).toContain("?refresh=");
    expect(after).not.toBe(before);
    await expect(page.locator(".card")).toContainText(
      "Conservée depuis la référence",
    );
    await expectVersion(page, secondVersion);
    await page.locator(".card").click();
    const download = page.waitForEvent("download");
    await page.locator("#download").click();
    expect(await readFile(await (await download).path())).toEqual(
      await readFile(samplePath),
    );
  } finally {
    server.close();
  }
});

test("activation waits for a picker, a hidden tab, a draft and idle", async ({
  page,
}) => {
  const first = await releaseFiles();
  const version = releaseVersion(first);
  const next = await independentlyBuiltRelease(
    version === "1.0.902" ? "1.0.903" : "1.0.902",
  );
  const server = await serveReleases(first);
  try {
    await page.goto(server.url);
    await waitForController(page);
    await expect(page.getByText("Aucune photo")).toBeVisible();
    await page.clock.install();
    const picker = page.waitForEvent("filechooser");
    await page.locator("#import").click();
    const chooser = await picker;
    await page.evaluate(() => {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          document.documentElement.dataset.updated = "yes";
        },
        { once: true },
      );
    });
    let navigations = 0;
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) navigations++;
    });
    server.deploy(next);
    await checkForUpdate(page);
    await expect(page.locator("html")).toHaveAttribute("data-updated", "yes");
    await page.clock.runFor(2500);
    expect(navigations).toBe(0);
    await chooser.setFiles(fileURLToPath(samplePath));
    await page.locator(".card").click();
    await page.locator("#title").fill("Brouillon conservé");
    await page.clock.runFor(3000);
    expect(navigations).toBe(0);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.locator("#save").click();
    await expect(page.locator(".card")).toContainText("Brouillon conservé");
    await page.clock.runFor(3000);
    expect(navigations).toBe(0);
    const reloaded = page.waitForEvent("framenavigated");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: false,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.runFor(2200).catch(() => {});
    await reloaded;
    await expect(page.locator(".card")).toContainText("Brouillon conservé");
    expect(navigations).toBe(1);
  } finally {
    server.close();
  }
});

test("album, export, import, search and notifications block a pending activation reload", async ({
  page,
}) => {
  const first = await releaseFiles();
  const next = await independentlyBuiltRelease(
    releaseVersion(first) === "1.0.904" ? "1.0.905" : "1.0.904",
  );
  const server = await serveReleases(first);
  try {
    await page.goto(server.url);
    await waitForController(page);
    await expect(page.getByText("Aucune photo")).toBeVisible();
    await makeAlbum(page, "Inventaire");
    const file = fileURLToPath(samplePath);
    await page.locator("#files").setInputFiles(file);
    await expect(page.locator(".card")).toHaveCount(1);
    await page.clock.install();
    await page.evaluate(() => {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => {
          document.documentElement.dataset.updated = "yes";
        },
        { once: true },
      );
    });
    let navigations = 0;
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) navigations++;
    });
    server.deploy(next);
    await checkForUpdate(page);
    await expect(page.locator("html")).toHaveAttribute("data-updated", "yes");
    await page.clock.runFor(2500);
    expect(navigations).toBe(0);
    await page.evaluate(() => {
      const read = Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer = async function () {
        Blob.prototype.arrayBuffer = read;
        document.documentElement.dataset.exportPaused = "yes";
        await new Promise<void>((resolve) =>
          document.addEventListener("finish-test-export", () => resolve(), {
            once: true,
          }),
        );
        return read.call(this);
      };
    });
    await page.locator("#export").click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-export-paused",
      "yes",
    );
    await page.locator("#photos").click();
    await page.clock.runFor(6500);
    expect(navigations).toBe(0);
    const archive = page.waitForEvent("download");
    await page.evaluate(() =>
      document.dispatchEvent(new Event("finish-test-export")),
    );
    await archive;
    await expect(page.locator("#toast")).toContainText("Archive ZIP prête");
    await page.clock.runFor(2500);
    expect(navigations).toBe(0);
    await page.locator("#query").fill("Inventaire");
    await page.clock.runFor(6000);
    expect(navigations).toBe(0);
    await page.locator("#photos").click();

    await page.evaluate(() => {
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = async function () {
        document.documentElement.dataset.importPaused = "yes";
        await new Promise<void>((resolve) =>
          document.addEventListener("finish-test-import", () => resolve(), {
            once: true,
          }),
        );
        return decode.call(this);
      };
    });
    await page.locator("#files").setInputFiles(file);
    await expect(page.locator("html")).toHaveAttribute(
      "data-import-paused",
      "yes",
    );
    await page.clock.runFor(6500);
    expect(navigations).toBe(0);
    await page.evaluate(() => {
      document.dispatchEvent(new Event("finish-test-import"));
    });
    await expect(page.locator("#toast")).toContainText("Photo enregistrée");
    const reloaded = page.waitForEvent("framenavigated");
    await page.locator("#photos").click();
    await page.clock.runFor(9000).catch(() => {});
    await reloaded;
    expect(navigations).toBe(1);
  } finally {
    server.close();
  }
});

test("failed downloads keep the installed release and retry preserves the library and other caches", async ({
  context,
  page,
}) => {
  const first = await releaseFiles();
  const version = releaseVersion(first);
  const nextVersion = version === "1.0.906" ? "1.0.907" : "1.0.906";
  const next = await independentlyBuiltRelease(nextVersion);
  const server = await serveReleases(first);
  try {
    await page.goto(server.url);
    await waitForController(page);
    await expect(page.getByText("Aucune photo")).toBeVisible();
    await page.locator("#files").setInputFiles(fileURLToPath(samplePath));
    await expect(page.locator(".card")).toHaveCount(1);
    await page.evaluate(async () => {
      await caches.open("another-project");
    });

    const missing = new Map(next);
    missing.delete("keys.svg");
    const wrong = new Map(next);
    const asset = next.get("keys.svg");
    if (!asset) throw new Error("Missing test asset");
    wrong.set("keys.svg", { ...asset, body: Buffer.from("<svg/>") });
    for (const broken of [missing, wrong]) {
      server.deploy(broken);
      await page.locator("#settings").click();
      await page.locator("#force-update").click();
      await expect(page.locator("#update-status")).toContainText("impossible");
      await context.setOffline(true);
      await page.reload();
      await expect(page.locator(".card")).toHaveCount(1);
      await expectVersion(page, version);
      await page.locator("#settings").click();
      await page.locator("#force-update").click();
      await expect(page.locator("#update-status")).toContainText("connexion");
      await page.locator("#close").click();
      await context.setOffline(false);
    }

    const oldTab = await context.newPage();
    await oldTab.goto(server.url);
    await expect(oldTab.locator(".card")).toHaveCount(1);
    await oldTab.locator(".card").click();
    await oldTab.locator("#title").fill("Brouillon de l’ancien onglet");
    server.deploy(next);
    await page.bringToFront();
    await page.locator("#settings").click();
    const reloaded = page.waitForEvent("framenavigated");
    await page.locator("#force-update").click();
    await reloaded;
    await expectVersion(page, nextVersion);
    await expect(oldTab.locator("#title")).toHaveValue(
      "Brouillon de l’ancien onglet",
    );
    expect(await page.evaluate(() => caches.keys())).toContain(
      "another-project",
    );
    await oldTab.close();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator(".card")).toHaveCount(1);
    await expectVersion(page, nextVersion);
  } finally {
    server.close();
  }
});

test("a fresh recovery release keeps pre-upgrade and newly saved originals after an offline restart", async ({
  context,
  page,
}) => {
  const first = await releaseFiles();
  const version = releaseVersion(first);
  const upgrade = await independentlyBuiltRelease(
    version === "1.0.908" ? "1.0.910" : "1.0.908",
  );
  const recovery = await independentlyBuiltRelease(
    version === "1.0.909" ? "1.0.911" : "1.0.909",
  );
  const server = await serveReleases(first);
  const sample = await readFile(samplePath);
  const extra = await readFile(
    new URL("../../public/icon-180.png", import.meta.url),
  );
  async function original(current: Page, title: string) {
    await current.locator(".card").filter({ hasText: title }).click();
    const download = current.waitForEvent("download");
    await current.locator("#download").click();
    const bytes = await readFile(await (await download).path());
    await current.locator("#close").click();
    return bytes;
  }
  async function save(title: string, buffer: Buffer) {
    await page
      .locator("#files")
      .setInputFiles({ name: title + ".png", mimeType: "image/png", buffer });
    await page
      .locator("#toast")
      .getByRole("button", { name: "Préciser" })
      .click();
    await page.locator("#title").fill(title);
    await page.locator("#save").click();
    await expect(
      page.locator(".card").filter({ hasText: title }),
    ).toBeVisible();
  }
  async function install(release: Awaited<ReturnType<typeof releaseFiles>>) {
    server.deploy(release);
    const navigation = page.waitForEvent("framenavigated");
    await checkForUpdate(page);
    await navigation;
    await expectVersion(page, releaseVersion(release));
  }
  try {
    await page.goto(server.url);
    await waitForController(page);
    await expect(page.getByText("Aucune photo")).toBeVisible();
    await save("Avant", sample);
    const before = await original(page, "Avant");
    await install(upgrade);
    await save("Après", extra);
    const after = await original(page, "Après");
    await install(recovery);
    await page.close();
    await context.setOffline(true);
    const reopened = await context.newPage();
    await reopened.goto(server.url);
    await expectVersion(reopened, releaseVersion(recovery));
    expect(await original(reopened, "Avant")).toEqual(before);
    expect(await original(reopened, "Après")).toEqual(after);
  } finally {
    server.close();
  }
});
