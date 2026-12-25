import { icon } from "./icons.ts";

export function element<T extends HTMLElement = HTMLElement>(selector: string) {
  const match = document.querySelector<T>(selector);
  if (!match) throw new Error("Missing UI element: " + selector);
  return match;
}

export function escapeHTML(value: unknown) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
}

export function button(
  id: string,
  symbol: string,
  label: string,
  style = "circle",
) {
  return `<button id="${id}" class="${style}" aria-label="${label}" title="${label}">${icon(symbol)}${style === "circle" ? "" : label}</button>`;
}
