import { defineConfig } from "vite";
import { release } from "./scripts/release.ts";

export default defineConfig({
  base: "/lumos/",
  appType: "mpa",
  plugins: [release()],
});
