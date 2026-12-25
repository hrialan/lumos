// The hash holds the whole navigation state, so a page discarded by iOS
// reopens on the same screen.

import { tick } from "svelte";

/** The photos among which a full-screen photo has its neighbours. */
export type PhotoList =
  | { kind: "quick" }
  | { kind: "album"; id: string }
  | { kind: "search"; query: string };

export type Route =
  | { screen: "photos" | "albums" | "settings" | "help" }
  | { screen: "intro"; step: string }
  | { screen: "search"; query: string }
  | { screen: "album"; id: string }
  | { screen: "photo"; id: string; list: PhotoList };

export function listHref(list: PhotoList): string {
  if (list.kind === "album") return `#/album/${encodeURIComponent(list.id)}`;
  if (list.kind === "search") {
    return `#/search/${encodeURIComponent(list.query)}`;
  }
  return "#/";
}

export function photoHref(list: PhotoList, id: string): string {
  const base = list.kind === "quick" ? "#" : listHref(list);
  return `${base}/photo/${encodeURIComponent(id)}`;
}

export function parseRoute(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  } catch {
    return { screen: "photos" };
  }
  const [first, second = "", third, fourth] = parts;
  if (first === "albums" || first === "settings" || first === "help") {
    return { screen: first };
  }
  if (first === "intro") return { screen: "intro", step: second };
  if (first === "photo" && second) {
    return { screen: "photo", id: second, list: { kind: "quick" } };
  }
  if ((first === "album" && second) || first === "search") {
    const list: PhotoList =
      first === "album"
        ? { kind: "album", id: second }
        : { kind: "search", query: second };
    if (third === "photo" && fourth) {
      return { screen: "photo", id: fourth, list };
    }
    return list.kind === "album"
      ? { screen: "album", id: list.id }
      : { screen: "search", query: list.query };
  }
  return { screen: "photos" };
}

let current = $state.raw(parseRoute(location.hash));
let currentHash = location.hash;
// Nothing renders these positions, so they need no reactivity.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const scrollPositions = new Map<string, number>();

addEventListener("hashchange", async () => {
  scrollPositions.set(currentHash, scrollY);
  currentHash = location.hash;
  current = parseRoute(currentHash);
  await tick();
  scrollTo(0, scrollPositions.get(currentHash) ?? 0);
});

export const router = {
  get route(): Route {
    return current;
  },
  /** Moves without a new history entry, for going back and to neighbours. */
  replace(href: string): void {
    location.replace(href);
  },
  push(href: string): void {
    location.hash = href;
  },
};
