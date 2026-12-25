// Durations and deadlines. Times are epoch milliseconds, `now` is always given.

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export interface Duration {
  label: string;
  ms: number;
}

/** Counted from the addition of the photo. */
export const QUICK_DURATIONS: readonly Duration[] = [
  { label: "1 heure", ms: HOUR },
  { label: "1 jour", ms: DAY },
  { label: "3 jours", ms: 3 * DAY },
  { label: "7 jours", ms: 7 * DAY },
  { label: "30 jours", ms: 30 * DAY },
];
export const DEFAULT_QUICK_DURATION = 3 * DAY;

/** Counted from the creation of the album. */
export const ALBUM_DURATIONS: readonly Duration[] = [
  { label: "1 semaine", ms: 7 * DAY },
  { label: "1 mois", ms: 30 * DAY },
  { label: "3 mois", ms: 90 * DAY },
  { label: "6 mois", ms: 180 * DAY },
  { label: "1 an", ms: 365 * DAY },
];
export const DEFAULT_ALBUM_DURATION = 90 * DAY;

/** An item is gone at its exact deadline, not after it. */
export function isExpired(expiresAt: number, now: number): boolean {
  return expiresAt <= now;
}

/** The durations that still leave some time to an item started at `start`. */
export function selectableDurations(
  durations: readonly Duration[],
  start: number,
  now: number,
): Duration[] {
  return durations.filter(({ ms }) => !isExpired(start + ms, now));
}

type Placement = {
  albumId: string | null;
  addedAt: number;
  expiresAt: number | null;
};

/** An album photo has no deadline of its own: it follows its album. */
export function placeInAlbum(albumId: string, addedAt: number): Placement {
  return { albumId, addedAt, expiresAt: null };
}

/**
 * Leaving an album counts as a new addition. Otherwise a photo from an old
 * album would have no selectable duration left.
 */
export function placeInQuickPhotos(now: number, duration: number): Placement {
  return { albumId: null, addedAt: now, expiresAt: now + duration };
}

const REMINDER_WINDOW = 3 * DAY;

/** True from 3 days before the deadline. */
export function needsReminder(expiresAt: number, now: number): boolean {
  return !isExpired(expiresAt, now) && expiresAt - now <= REMINDER_WINDOW;
}
