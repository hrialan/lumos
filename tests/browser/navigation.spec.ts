import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { makeAlbum, samplePath } from "./storage-fixture.ts";

test.use({ serviceWorkers: "block" });

test("the mobile layout keeps capture and installation visible without overflow", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "userAgent", { value: "iPhone" }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 740],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".empty img")).toBeVisible();
    await expect(page.locator("#install")).toBeInViewport({ ratio: 1 });
    await page.locator("#capture").click({ trial: true });
  }
  for (const width of [1280, 768, 320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator("#capture")).toBeInViewport();
  }
  await page.locator("#install-guide").click();
  await expect(page.locator(".steps")).toContainText("Safari");
  await page.locator("#ok").click();
  await expect(page.locator("#install")).toBeHidden();
  await page.reload();
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await expect(page.locator("#install")).toBeHidden();
  await page.locator("#settings").click();
  await page.locator("#install-info").click();
  await expect(page.locator(".steps")).toContainText("Safari");
});

test("nested settings support keyboard return and restore focus", async ({
  page,
}) => {
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.locator("#settings").press("Enter");
  await page.locator("#storage-info").press("Enter");
  await expect(page.locator("#heading")).toHaveText(
    "Stockage et confidentialité",
  );
  await page.locator("#ok").press("Enter");
  await expect(page.locator("#storage-info")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toBeHidden();
  await expect(page.locator("#settings")).toBeFocused();
});

test("draft zoom, album moves, scoped search and sort keep their library behavior", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date("2026-03-28T12:00:00Z") });
  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();

  const buffer = await readFile(samplePath);
  await page
    .locator("#files")
    .setInputFiles({ name: "ancienne.png", mimeType: "image/png", buffer });
  await page.locator(".card").click();
  await page.locator("#title").fill("Clés");
  await page.locator("#place").fill("Bureau");
  await page.locator("#zoom").click();
  await page
    .locator("#panel img")
    .evaluate((image: HTMLImageElement) => image.decode());
  await page.locator("#return").click();
  await expect(page.locator("#title")).toHaveValue("Clés");
  await expect(page.locator("#place")).toHaveValue("Bureau");
  await page.locator("#save").click();
  await expect(page.locator("dialog")).toBeHidden();

  await page.clock.setSystemTime(new Date("2026-03-28T12:05:00Z"));
  await page
    .locator("#files")
    .setInputFiles({ name: "nouvelle.png", mimeType: "image/png", buffer });
  await expect(page.locator(".card")).toHaveCount(2);
  await expect(page.locator(".card").first()).not.toContainText("Clés");
  await page.locator("#sort").click();
  await page.getByRole("button", { name: "Plus anciens" }).click();
  await expect(page.locator(".card").first()).toContainText("Clés");

  await makeAlbum(page, "Séjour");
  await makeAlbum(page, "Inventaire");
  await page.locator("#photos").click();
  await page.locator(".card").filter({ hasText: "Clés" }).click();
  await page.locator("#group").selectOption({ label: "Séjour" });
  await expect(page.locator("#days")).toBeHidden();
  await page.locator("#save").click();
  await expect(page.locator(".card")).toHaveCount(1);

  await page.locator("#find").click();
  await page.locator("#query").fill("cles BUREAU");
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toContainText("Séjour");
  await page.locator("#albums").click();
  await page.locator("#find").click();
  await page.locator("#query").fill("bureau");
  await expect(page.getByText("Aucun résultat")).toBeVisible();
  await page.locator("#query").fill("sejour");
  await expect(page.locator(".card")).toHaveCount(1);
  await page.locator(".card").click();
  await page.locator("#find").click();
  await page.locator("#query").fill("nouvelle");
  await expect(page.getByText("Aucun résultat")).toBeVisible();
  await page.locator("#query").fill("bureau");
  await expect(page.locator(".card")).toContainText("Clés");
});

test("installed iPhone suppresses the hint and Android Chrome shows it once", async ({
  browser,
  baseURL,
}) => {
  for (const installed of [true, false]) {
    const context = await browser.newContext({
      baseURL,
      serviceWorkers: "block",
      userAgent: installed ? "iPhone" : "Android",
      viewport: { width: 390, height: 844 },
    });
    try {
      if (installed)
        await context.addInitScript(() =>
          Object.defineProperty(navigator, "standalone", { value: true }),
        );
      const page = await context.newPage();
      await page.goto("./");
      await expect(page.getByText("Aucune photo")).toBeVisible();
      if (installed) await expect(page.locator("#install")).toBeHidden();
      else {
        await page.locator("#install-guide").click();
        await expect(page.locator(".steps")).toContainText("Chrome");
        await page.locator("#ok").click();
        await page.reload();
        await expect(page.getByText("Aucune photo")).toBeVisible();
        await expect(page.locator("#install")).toBeHidden();
        const picker = page.waitForEvent("filechooser");
        await page.locator("#capture").click();
        const chooser = await picker;
        await expect(page.locator("#native")).toHaveAttribute(
          "capture",
          "environment",
        );
        await chooser.setFiles({
          name: "test.png",
          mimeType: "image/png",
          buffer: await readFile(samplePath),
        });
        await expect(page.locator(".card")).toHaveCount(1);
      }
    } finally {
      await context.close();
    }
  }
});
