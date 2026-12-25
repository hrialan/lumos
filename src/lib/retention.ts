// Durations and deadlines. Times are epoch milliseconds, `now` is always given.

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export interface Duration {
  /** With a non-breaking space. */
  label: string;
  ms: number;
}

/** Counted from the addition of the photo. */
export const QUICK_DURATIONS: readonly Duration[] = [
  { label: "1\u00a0heure", ms: HOUR },
  { label: "1\u00a0jour", ms: DAY },
  { label: "3\u00a0jours", ms: 3 * DAY },
  { label: "7\u00a0jours", ms: 7 * DAY },
  { label: "30\u00a0jours", ms: 30 * DAY },
];
export const DEFAULT_QUICK_DURATION = 3 * DAY;

/** Counted from the creation of the album. */
export const ALBUM_DURATIONS: readonly Duration[] = [
  { label: "1\u00a0semaine", ms: 7 * DAY },
  { label: "1\u00a0mois", ms: 30 * DAY },
  { label: "3\u00a0mois", ms: 90 * DAY },
  { label: "6\u00a0mois", ms: 180 * DAY },
  { label: "1\u00a0an", ms: 365 * DAY },
];
export const DEFAULT_ALBUM_DURATION = 90 * DAY;

/** An item is gone at its exact deadline, not after it. */
export function isExpired(expiresAt: number, now: number): boolean {
  return expiresAt <= now;
}

/** Order of the quick photos: next to expire first, then oldest first. */
export function byDeadline(
  a: { expiresAt: number | null; addedAt: number },
  b: { expiresAt: number | null; addedAt: number },
): number {
  return (a.expiresAt ?? 0) - (b.expiresAt ?? 0) || a.addedAt - b.addedAt;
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

/** Shown in the "soon" colour: under a day, or like the reminder of an album. */
export function isSoon(
  expiresAt: number,
  now: number,
  inAlbum: boolean,
): boolean {
  return inAlbum ? needsReminder(expiresAt, now) : expiresAt - now < DAY;
}
