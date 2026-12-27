// Draws the app icons: public/logo.svg and its PNG versions.
// Usage: npm run icons. CHROMIUM_PATH selects another browser than the one of Playwright.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const target = new URL("../public/", import.meta.url);

/** The motes that leave the orb: position and radius. */
const MOTES = [
  [628, 396, 58],
  [742, 470, 38],
  [560, 284, 38],
  [724, 300, 44],
  [838, 372, 24],
  [656, 188, 24],
  [828, 196, 28],
  [908, 268, 13],
  [756, 118, 13],
];

/**
 * `scale` is smaller for the "maskable" icon, which Android may cut out to a
 * circle of 80% of the width. Only the SVG has rounded corners: each system
 * applies its own mask to the PNG icons, and iOS shows transparency in black.
 */
const draw = ({ scale = 1, radius = 0 } = {}) => `<svg
  xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="sky" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2450d8"/>
      <stop offset=".5" stop-color="#122a86"/>
      <stop offset="1" stop-color="#081238"/>
    </linearGradient>
    <radialGradient id="halo">
      <stop offset=".3" stop-color="#4f9bff" stop-opacity=".6"/>
      <stop offset="1" stop-color="#4f9bff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="body" cx=".68" cy=".28" r=".85">
      <stop offset="0" stop-color="#e6f7ff"/>
      <stop offset=".4" stop-color="#7cc4ff"/>
      <stop offset="1" stop-color="#2a5cf0"/>
    </radialGradient>
    <linearGradient id="motes" gradientUnits="userSpaceOnUse" x1="540" y1="480" x2="900" y2="130">
      <stop offset="0" stop-color="#d9f2ff"/>
      <stop offset="1" stop-color="#7ff0e0"/>
    </linearGradient>
    <mask id="fray" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
      <path d="M0 0h1024v1024H0z" fill="#fff"/>
      <circle cx="694" cy="330" r="214"/>
    </mask>
  </defs>
  <rect width="1024" height="1024" rx="${radius}" fill="url(#sky)"/>
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
    <circle cx="440" cy="584" r="440" fill="url(#halo)"/>
    <circle cx="440" cy="584" r="286" fill="url(#body)" mask="url(#fray)"/>
    <g fill="url(#motes)">
      ${MOTES.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("\n      ")}
    </g>
  </g>
</svg>
`;

writeFileSync(new URL("logo.svg", target), draw({ radius: 232 }));

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage();
for (const [name, size, options] of [
  ["icon-180.png", 180],
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512, { scale: 0.76 }],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}</style>${draw(options)}`);
  const path = new URL(name, target).pathname;
  await page.screenshot({ path });
}
await browser.close();
