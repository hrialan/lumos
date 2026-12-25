import { readFileSync } from "node:fs";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** public/sw.js is the only place where the version is written. */
function readVersion(): string {
  const worker = readFileSync(new URL("public/sw.js", import.meta.url), "utf8");
  const version = /const CACHE = "lumos-v(\d+)"/.exec(worker)?.[1];
  if (!version) throw new Error("No version found in public/sw.js");
  return version;
}

/** Build only: the development server needs inline styles and a WebSocket. */
const contentSecurityPolicy: Plugin = {
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      injectTo: "head-prepend",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content:
          "default-src 'self'; img-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
    },
  ],
};

export default defineConfig({
  base: "/lumos/",
  plugins: [svelte({ configFile: false }), contentSecurityPolicy],
  define: { __LUMOS_VERSION__: JSON.stringify(readVersion()) },
  build: {
    cssCodeSplit: false,
    rolldownOptions: {
      output: {
        // Stable names: the list of offline files in sw.js is written by hand.
        entryFileNames: "app.js",
        assetFileNames: "[name][extname]",
        codeSplitting: false,
      },
    },
  },
  test: { include: ["tests/unit/**/*.test.ts"] },
});
