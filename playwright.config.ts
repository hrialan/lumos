import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173/lumos/";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  use: { baseURL, actionTimeout: 5_000, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: [
    {
      // Serves dist/: run `npm run build` first.
      command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
      url: baseURL,
    },
    {
      // Serves src/ to the tests of a single module.
      command: "npm run dev -- --host 127.0.0.1 --port 4174 --strictPort",
      url: "http://127.0.0.1:4174/lumos/",
    },
  ],
});
