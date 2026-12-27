import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/app.css", "utf8");
const [light, dark] = css.split("prefers-color-scheme: dark");

const tokens = (text: string) =>
  Object.fromEntries(
    [...text.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [
      name,
      hex!,
    ]),
  );

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high! + 0.05) / (low! + 0.05);
}

test.each([
  ["light", tokens(light!)],
  ["dark", { ...tokens(light!), ...tokens(dark!) }],
])("text is readable in the %s theme", (_theme, colours) => {
  for (const [text, background] of [
    ["ink", "paper"],
    ["ink", "fill"],
    ["muted", "paper"],
    ["muted", "fill"],
    ["danger", "paper"],
    ["danger", "fill"],
    ["on-action", "action"],
    ["on-soon", "soon"],
  ] as const) {
    expect(
      contrast(colours[text]!, colours[background]!),
      `${text} on ${background}`,
    ).toBeGreaterThanOrEqual(4.5);
  }
});
