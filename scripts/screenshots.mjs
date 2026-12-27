// Takes the screenshots of the README, with drawn photos.
// Usage: npm run build, npm run preview, then npm run screenshots.
// CHROMIUM_PATH selects another browser than the one of Playwright.
import { chromium } from "@playwright/test";

const app = process.env.LUMOS_URL ?? "http://localhost:4173/lumos/";
const target = new URL("../.github/images/", import.meta.url).pathname;

const text = (value, x, y, size, fill) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" fill="${fill}" text-anchor="middle" font-family="sans-serif">${value}</text>`;

/** Square drawings of 400 units, on a background of two colours. */
const photos = {
  parking: [
    "#5b7fb8",
    "#1c2c52",
    `<path d="M0 270h400v130H0z" fill="#142040"/><path d="M130 270 70 400M270 270l60 130" stroke="#fff" stroke-width="7"/><rect x="120" y="70" width="160" height="130" rx="22" fill="#2f7bf6"/>${text("B2", 200, 163, 82, "#fff")}`,
  ],
  locker: [
    "#6fc3c9",
    "#1f6a80",
    `<g fill="#fff" fill-opacity=".2"><rect x="20" y="40" width="110" height="330" rx="14"/><rect x="270" y="40" width="110" height="330" rx="14"/></g><rect x="145" y="40" width="110" height="330" rx="14" fill="#eafcfb"/>${text("38", 200, 130, 60, "#1f6a80")}<circle cx="232" cy="220" r="9" fill="#1f6a80"/>`,
  ],
  code: [
    "#8a8fe8",
    "#33357f",
    `<rect x="115" y="50" width="170" height="300" rx="30" fill="#1b1c4d"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<circle cx="${152 + (i % 3) * 48}" cy="${170 + Math.floor(i / 3) * 56}" r="16" fill="#aeb3ff"/>`).join("")}${text("4 7 1 9", 200, 112, 32, "#7ff0e0")}`,
  ],
  bike: [
    "#a8d8b9",
    "#2d7a68",
    `<g fill="none" stroke="#fff" stroke-width="12" stroke-linejoin="round"><circle cx="115" cy="260" r="62"/><circle cx="285" cy="260" r="62"/><path d="M115 260 160 160h95l30 100M160 160l45 100h-90M205 260l50-100"/></g>`,
  ],
  ticket: [
    "#c5d6f2",
    "#6d8cc9",
    `<rect x="70" y="110" width="260" height="180" rx="24" fill="#fff"/><path d="M240 110v180" stroke="#6d8cc9" stroke-width="5" stroke-dasharray="12 10"/>${text("C 14", 155, 215, 48, "#25447f")}`,
  ],
  room: [
    "#d5dcec",
    "#8895b8",
    `<path d="M0 300h400v100H0z" fill="#5d6a90"/><rect x="60" y="70" width="130" height="150" rx="8" fill="#a9d8ff"/><path d="M125 70v150M60 145h130" stroke="#fff" stroke-width="8"/><rect x="250" y="110" width="95" height="190" rx="6" fill="#f3f6fd"/><circle cx="265" cy="210" r="6" fill="#5d6a90"/>`,
  ],
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

const studio = await browser.newPage({
  viewport: { width: 900, height: 900 },
});
const files = {};
for (const [name, [top, bottom, drawing]] of Object.entries(photos)) {
  await studio.setContent(
    `<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><linearGradient id="a" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><path d="M0 0h400v400H0z" fill="url(#a)"/>${drawing}</svg>`,
  );
  files[name] = {
    name: `${name}.png`,
    mimeType: "image/png",
    buffer: await studio.screenshot(),
  };
}

async function capture(theme) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: theme,
    reducedMotion: "reduce",
    locale: "fr-FR",
  });
  const page = await context.newPage();
  const shot = (name) =>
    page.screenshot({ path: `${target}${name}-${theme}.png` });
  const importPhotos = async (names) => {
    const chooser = page.waitForEvent("filechooser");
    await page.getByLabel("Importer des photos").click();
    await (await chooser).setFiles(names.map((name) => files[name]));
    // The message that counts the photos.
    await page.locator(".toast p").waitFor();
    await page.locator(".toast p").waitFor({ state: "detached" });
  };

  await page.goto(app);
  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("button", { name: "Commencer" }).click();
  await page.getByText("Prendre une photo").waitFor();
  await shot("home");

  for (const [duration, names] of [
    ["1 heure", ["parking"]],
    ["1 jour", ["locker"]],
    ["3 jours", ["code"]],
    ["7 jours", ["bike", "ticket", "room"]],
  ]) {
    await page.goto(`${app}#/settings`);
    await page.getByRole("radio", { name: duration }).check();
    await page.goto(`${app}#/`);
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await importPhotos(names);
  }
  await shot("photos");

  await page.getByRole("listitem").getByRole("link").nth(1).click();
  await page.getByRole("img").waitFor();
  await shot("photo");

  await context.close();
}

await Promise.all(["light", "dark"].map(capture));
await browser.close();
