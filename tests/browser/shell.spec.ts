import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("the project path serves the French shell and installation assets", async ({
  page,
  request,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    const text = message.text();
    if (/content.security.policy/i.test(text)) errors.push(text);
  });

  await page.goto("./");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(
    page.getByRole("heading", { name: "Photos éphémères" }),
  ).toBeVisible();
  await expect(page.getByText("Aucune photo")).toBeVisible();

  const csp = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(csp).toHaveAttribute("content", /default-src 'self'/);
  await expect(csp).toHaveAttribute("content", /object-src 'none'/);
  await expect(csp).toHaveAttribute("content", /form-action 'none'/);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "no-referrer",
  );

  const assets = await page
    .locator("script[src], link[href], img[src]")
    .evaluateAll((elements) =>
      elements.map((element) => {
        const path =
          element.getAttribute("src") ?? element.getAttribute("href") ?? "";
        return new URL(path, document.baseURI).href;
      }),
    );
  expect(assets.length).toBeGreaterThan(5);
  for (const asset of assets) {
    expect(asset.startsWith(baseURL ?? "")).toBe(true);
    const response = await request.get(asset);
    expect(response.ok(), asset).toBe(true);
    expect(response.headers()["content-type"], asset).not.toContain(
      "text/html",
    );
  }

  const manifestUrl = new URL("manifest.webmanifest", baseURL);
  const manifest = await (await request.get(manifestUrl.href)).json();
  expect(new URL(manifest.start_url, manifestUrl).href).toBe(baseURL);
  expect(new URL(manifest.scope, manifestUrl).href).toBe(baseURL);
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual([
    "192x192",
    "512x512",
  ]);
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, manifestUrl).href);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  await page
    .locator(".brand img, .empty img")
    .evaluateAll((images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    );
  expect(errors).toEqual([]);
});

test("settings displays the version from the release metadata", async ({
  page,
  request,
}) => {
  const response = await request.get("./release.json");
  expect(response.ok()).toBe(true);
  const release = await response.json();
  expect(release.commit).toMatch(/^[a-f0-9]{40}$/);
  expect(release.version).toMatch(/^[\w.-]{1,64}$/);

  await page.goto("./");
  await expect(page.getByText("Aucune photo")).toBeVisible();
  await page.getByRole("button", { name: "Réglages" }).click();
  await expect(
    page.getByText(`Version ${release.version}`, { exact: true }),
  ).toBeVisible();
});
