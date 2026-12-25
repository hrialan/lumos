import type { Album, Photo } from "./records.ts";

export const DAY = 86_400_000;
export const MAX_DAYS = 30;
export const DEFAULT_DAYS = 3;
export const DURATION_OPTIONS = [
  1 / 24,
  3 / 24,
  6 / 24,
  12 / 24,
  ...Array.from({ length: MAX_DAYS }, (_, index) => index + 1),
];

export function addedDeadline(created: number, days: number) {
  return created + days * DAY;
}

export function isExpired(deadline: number | undefined, now: number) {
  return deadline !== undefined && deadline <= now;
}

export function photoDeadline(
  photo: Pick<Photo, "created" | "expires">,
  album: Pick<Album, "expires"> | null | undefined,
) {
  if (album?.expires === undefined) return photo.expires;
  return Math.min(album.expires, addedDeadline(photo.created, MAX_DAYS));
}
