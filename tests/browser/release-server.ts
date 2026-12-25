import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import { extname } from "node:path";
import type { Page } from "@playwright/test";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};

/**
 * Serves dist/ like GitHub Pages, HTTP cache included. Tests can change the
 * published version and the state of the network.
 */
export async function startRelease() {
  const published = Number(
    /"lumos-v(\d+)"/.exec(readFileSync("dist/sw.js", "utf8"))![1],
  );
  const state = {
    version: published,
    mode: "online" as "online" | "offline" | "stalled",
  };
  const sockets = new Set<Socket>();
  const server = createServer((request, response) => {
    if (state.mode === "offline") return void request.socket.destroy();
    if (state.mode === "stalled") return; // never answers
    const path = new URL(request.url!, "http://localhost").pathname;
    const name = path.replace(/^\/lumos\//, "") || "index.html";
    let body: Buffer;
    try {
      body = readFileSync(`dist/${name}`);
    } catch {
      return void response.writeHead(404).end();
    }
    // A release changes the worker and the number built into the app.
    if (name === "sw.js") {
      body = Buffer.from(
        String(body).replace(
          `"lumos-v${published}"`,
          `"lumos-v${state.version}"`,
        ),
      );
    }
    if (name === "app.js") {
      body = Buffer.from(
        String(body).replace(
          `Lumos, version ${published}`,
          `Lumos, version ${state.version}`,
        ),
      );
    }
    response.writeHead(200, {
      "content-type": TYPES[extname(name)] ?? "application/octet-stream",
      "cache-control": "max-age=600",
    });
    response.end(body);
  });
  server.on("connection", (socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  const { port } = server.address() as AddressInfo;
  return Object.assign(state, {
    url: `http://127.0.0.1:${port}/lumos/`,
    /** Waits until the worker controls the page and has cached the app. */
    installed: (page: Page) =>
      page.waitForFunction(() => navigator.serviceWorker.controller !== null),
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  });
}
