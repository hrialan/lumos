import { defineConfig } from "@playwright/test";

const origin = "http://127.0.0.1:4173";
const baseURL = new URL("/lumos/", origin).href;

export default defineConfig({
  testDir: "./tests/browser",
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
  },
});
