import { element } from "./dom.ts";

export type Tab = "photos" | "albums";
export const query = element<HTMLInputElement>("#query");
const nav = element("nav");

export function resetSearch() {
  query.value = "";
  nav.classList.remove("searching");
}

export function toggleSearch() {
  if (nav.classList.toggle("searching")) {
    query.focus();
    return true;
  }
  query.value = "";
  return false;
}
