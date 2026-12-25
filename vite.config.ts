import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/lumos/",
  plugins: [svelte({ configFile: false })],
  test: {
    include: ["tests/unit/**/*.test.ts"],
  },
});
