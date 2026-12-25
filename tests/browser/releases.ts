import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

const project = fileURLToPath(new URL("../../", import.meta.url));
export const dist = join(project, "dist");

const mime: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "application/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

type Release = Map<string, { body: Buffer; contentType: string }>;

export async function releaseFiles(directory = dist): Promise<Release> {
  const files = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  const result: Release = new Map();
  for (const file of files) {
    if (!file.isFile()) continue;
    const fullPath = join(file.parentPath, file.name);
    const path = relative(directory, fullPath).split(sep).join("/");
    result.set(path, {
      body: await readFile(fullPath),
      contentType: mime[extname(path)] ?? "application/octet-stream",
    });
  }
  return result;
}

export async function independentlyBuiltRelease(version: string) {
  const output = await mkdtemp(join(tmpdir(), "lumos-release-"));
  try {
    execFileSync(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "build",
        "--bypass-lock",
        "--outDir",
        output,
      ],
      {
        cwd: project,
        env: { ...process.env, LUMOS_VERSION: version },
        stdio: "pipe",
      },
    );
    return await releaseFiles(output);
  } finally {
    await rm(output, { recursive: true });
  }
}

export function releaseVersion(files: Release) {
  const metadata = files.get("release.json");
  if (!metadata) throw new Error("Missing release metadata");
  return (JSON.parse(metadata.body.toString("utf8")) as { version: string })
    .version;
}

export async function serveReleases(initial: Release) {
  let files = initial;
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;
    const asset =
      path.startsWith("/lumos/") &&
      files.get(path.slice("/lumos/".length) || "index.html");
    if (asset) {
      response.writeHead(200, {
        "Content-Type": asset.contentType,
        "Cache-Control": "no-store",
      });
      response.end(asset.body);
    } else response.writeHead(404).end();
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Cannot start release server");
  return {
    url: `http://127.0.0.1:${address.port}/lumos/`,
    deploy(release: Release) {
      files = release;
    },
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

export async function checkForUpdate(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
}

export async function waitForController(page: Page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}
