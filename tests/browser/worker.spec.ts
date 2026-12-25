import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const dist = fileURLToPath(new URL("../../dist/", import.meta.url));

async function releaseFiles() {
  return (await readdir(dist, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/"),
    );
}

test("the shell inventory matches the files and includes the navigation alias", async () => {
  const worker = await readFile(join(dist, "sw.js"), "utf8");
  const inventory = JSON.parse(
    worker.match(/^const shellAssets = (.+);$/m)?.[1] ?? "{}",
  );
  const contents = (await releaseFiles()).filter(
    (path) => path !== "sw.js" && !path.endsWith(".map"),
  );
  const expected: Record<string, string> = {};
  for (const path of contents) {
    const bytes = await readFile(join(dist, path));
    expected[path] = createHash("sha256").update(bytes).digest("hex");
  }
  expected["./"] = expected["index.html"];
  expect(inventory).toEqual(expected);
});

test("a previously installed release reopens offline", async ({
  context,
  page,
}) => {
  await page.goto("./");
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.close();
  await context.setOffline(true);
  const reopened = await context.newPage();
  await reopened.goto("./");
  await expect(
    reopened.getByRole("heading", { name: "Photos éphémères" }),
  ).toBeVisible();
  await expect(reopened.getByText("Aucune photo")).toBeVisible();
  await reopened.getByRole("button", { name: "Aide" }).click();
  await expect(
    reopened.getByRole("heading", { name: "À quoi sert Lumos ?" }),
  ).toBeVisible();
  await expect(reopened.locator(".local")).toContainText("stockées localement");
  await expect(reopened.locator(".uses")).toContainText("voiture de location");
  await reopened
    .locator(".uses img")
    .evaluateAll((images) =>
      Promise.all(images.map((image) => (image as HTMLImageElement).decode())),
    );
});

test("a missing shell file prevents worker activation and removes staging", async ({
  page,
}) => {
  const types: Record<string, string> = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "application/javascript",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
  };
  const files = new Set(await releaseFiles());
  files.delete("keys.svg");
  let missingAssetRequested = false;
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    const path = url.pathname.slice("/lumos/".length) || "index.html";
    if (path === "keys.svg") missingAssetRequested = true;
    try {
      if (!files.has(path) || !url.pathname.startsWith("/lumos/"))
        throw new Error();
      const file = await readFile(join(dist, path));
      response.writeHead(200, {
        "Content-Type": types[extname(path)] ?? "application/octet-stream",
        "Cache-Control": "no-store",
      });
      response.end(file);
    } catch {
      response.writeHead(404);
      response.end();
    }
  });
  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test server address");

    await page.goto(`http://127.0.0.1:${address.port}/lumos/`);
    await expect.poll(() => missingAssetRequested).toBe(true);
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([]);
    expect(
      await page.evaluate(() => navigator.serviceWorker.controller),
    ).toBeNull();
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
