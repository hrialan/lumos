// Draws the app icons: public/logo.svg and its PNG versions.
// Usage: npm run icons. CHROMIUM_PATH selects another browser than the one of Playwright.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const target = new URL("../public/", import.meta.url);

/**
 * The photo turns into dots towards its top right corner: a grid whose dots
 * shrink with the distance to the part that is left.
 */
const STEP = 88;
const LEFT = 146;
const TOP = 174;
const SIDE = 8 * STEP;
const dots = [];
for (let column = 0; column < 9; column++) {
  for (let row = -1; row < 8; row++) {
    const progress = (column - row - 2) / 7;
    const outside = column > 7 || row < 0;
    // Outside the photo, only the smallest ones.
    if (progress < 0 || progress > 0.9 || (outside && progress < 0.55))
      continue;
    const x = LEFT + STEP * (column + 0.5);
    const y = TOP + STEP * (row + 0.5);
    dots.push([x, y, 43 * (1 - progress) ** 0.8]);
  }
}
const circles = dots
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`)
  .join("");

/**
 * A photo of a mountain that erases itself, with the track of a skier: the idea
 * of Lumos came on the slopes.
 *
 * `scale` is smaller for the "maskable" icon, which Android may cut out to a
 * circle of 80% of the width. Only the SVG has rounded corners: each system
 * applies its own mask to the PNG icons, and iOS shows transparency in black.
 */
const draw = ({ scale = 1, radius = 0 } = {}) => `<svg
  xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="back" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2450d8"/>
      <stop offset=".5" stop-color="#122a86"/>
      <stop offset="1" stop-color="#081238"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5aa9ff"/>
      <stop offset="1" stop-color="#d5efff"/>
    </linearGradient>
    <linearGradient id="slope" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#bcdcff"/>
    </linearGradient>
    <clipPath id="photo"><rect x="${LEFT}" y="${TOP}" width="${SIDE}" height="${SIDE}" rx="150"/></clipPath>
    <clipPath id="shape"><path clip-path="url(#photo)" d="M0 0H${LEFT + STEP * 2}V${TOP}L${LEFT + SIDE} ${TOP + STEP * 6}H1024V1024H0z"/>${circles}</clipPath>
  </defs>
  <rect width="1024" height="1024" rx="${radius}" fill="url(#back)"/>
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
    <g clip-path="url(#shape)">
      <path d="M0 0H1024V1024H0z" fill="url(#sky)"/>
      <circle cx="306" cy="334" r="60" fill="#fff"/>
      <path d="M430 700 700 400 1000 730V900H430z" fill="#6ea6f2"/>
      <path d="M100 760 408 452q30-30 60 0L800 790V900H100z" fill="url(#slope)"/>
      <path d="M438 430q16 6 30 22L800 790V900H640L520 690l-66-52 40-92z" fill="#3f74dc"/>
      <path d="M100 748C300 660 470 700 620 752S820 790 900 760V900H100z" fill="#fff"/>
      <path d="M452 716c-70 22-86 40-30 58s50 40-30 76" fill="none" stroke="#5b94ee" stroke-width="20" stroke-linecap="round"/>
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
