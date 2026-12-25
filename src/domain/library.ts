import type { Photo } from "./records.ts";

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function searchTerms(query: string) {
  const value = normalize(query.trim());
  return value ? value.split(/\s+/) : [];
}

export function matchesTerms(value: string, terms: readonly string[]) {
  const text = normalize(value);
  return terms.every((term) => text.includes(term));
}

export function matchesPhoto(
  photo: Pick<Photo, "title" | "place" | "note" | "name" | "album">,
  displayedDate: string,
  terms: readonly string[],
) {
  return matchesTerms(
    [
      photo.title,
      photo.place,
      photo.note,
      photo.name,
      photo.album?.name,
      displayedDate,
    ].join(" "),
    terms,
  );
}

interface LibraryTimes {
  created: number;
  expires?: number;
}

export function compareLibraryTimes(
  order: number,
  a: LibraryTimes,
  b: LibraryTimes,
) {
  if (order === 2) {
    const first = a.expires ?? Infinity;
    const second = b.expires ?? Infinity;
    return first === second ? 0 : first - second;
  }
  return order === 1 ? a.created - b.created : b.created - a.created;
}
