// Draws the app icons: public/logo.svg and its PNG versions.
// Usage: npm run icons. CHROMIUM_PATH selects another browser than the one of Playwright.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const target = new URL("../public/", import.meta.url);

/**
 * The photo turns into dots towards its top right corner: a grid whose dots
 * shrink with the distance to the part that is left. It goes beyond the frame
 * for the icon drawn at a smaller scale.
 */
const STEP = 128;
const dots = [];
for (let column = -2; column < 10; column++) {
  for (let row = -2; row < 10; row++) {
    const progress = (column - row - 2) / 6;
    if (progress < 0 || progress > 0.8) continue;
    const radius = 63 * (1 - progress) ** 0.75;
    dots.push([STEP * (column + 0.5), STEP * (row + 0.5), radius]);
  }
}
const circles = dots
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`)
  .join("");

/**
 * A photo of a mountain that erases itself, with the track of a skier: the idea
 * of Lumos came on the slopes. It fills the icon.
 *
 * `scale` is smaller for the "maskable" icon, which Android may cut out to a
 * circle of 80% of the width. Only the SVG has rounded corners: each system
 * applies its own mask to the PNG icons, and iOS shows transparency in black.
 */
const draw = ({ scale = 1, radius = 0 } = {}) => `<svg
  xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="night" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0b1a52"/>
      <stop offset="1" stop-color="#2450d8"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5aa9ff"/>
      <stop offset="1" stop-color="#d5efff"/>
    </linearGradient>
    <linearGradient id="slope" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#bcdcff"/>
    </linearGradient>
    <clipPath id="icon"><rect width="1024" height="1024" rx="${radius}"/></clipPath>
    <clipPath id="photo"><path d="M-256-256H0L1280 1024V1280H-256z"/>${circles}</clipPath>
  </defs>
  <g clip-path="url(#icon)">
    <path d="M0 0H1024V1024H0z" fill="url(#night)"/>
    <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
      <g clip-path="url(#photo)">
        <path d="M-256-256H1280V1280H-256z" fill="url(#sky)"/>
        <circle cx="225" cy="250" r="84" fill="#fff"/>
        <path d="M430 760 790 400 1280 890V1000H430z" fill="#6ea6f2"/>
        <path d="M-256 1046 418 372q40-38 80 0L1126 1000H-256z" fill="url(#slope)"/>
        <path d="M458 344q22 8 40 28L1126 1000H740L560 690l-88-70 54-120z" fill="#3f74dc"/>
        <path d="M-256 900Q-130 845-10 800C260 690 480 730 680 800S940 850 1040 810Q1160 760 1280 740V1280H-256z" fill="#fff"/>
        <path d="M470 765c-100 30-124 56-44 78s72 56-40 100" fill="none" stroke="#5b94ee" stroke-width="28" stroke-linecap="round"/>
      </g>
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
  ["icon-maskable-512.png", 512, { scale: 0.8 }],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}</style>${draw(options)}`);
  const path = new URL(name, target).pathname;
  await page.screenshot({ path });
}
await browser.close();
