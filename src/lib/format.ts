import { DAY, HOUR } from "./retention.ts";

const MINUTE = 60_000;

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });
const dateTime = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
});
const clock = new Intl.DateTimeFormat("fr-FR", { timeStyle: "short" });

export const formatDate = (time: number) => date.format(time);
export const formatDateTime = (time: number) => dateTime.format(time);

/** Beyond this, a date without its year could be mistaken for a closer one. */
const YEAR_NEEDED = 300 * DAY;

const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const weekday = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const isFar = (time: number, now: number) => Math.abs(time - now) > YEAR_NEEDED;

/** "24 février", with the year when it is far from `now`. */
export function formatDay(time: number, now: number): string {
  return isFar(time, now) ? formatDate(time) : day.format(time);
}

/**
 * "aujourd’hui à 09:12", "hier à…", "demain à…", or "lundi 28 décembre à 14:20",
 * with the year when it is far from `now`.
 */
export function formatMoment(time: number, now: number): string {
  const midnight = (value: number) => new Date(value).setHours(0, 0, 0, 0);
  // Rounded: a day has 23 or 25 hours when the clocks change.
  const days = Math.round((midnight(time) - midnight(now)) / DAY);
  const names = new Map([
    [-1, "hier"],
    [0, "aujourd’hui"],
    [1, "demain"],
  ]);
  const year = isFar(time, now) ? ` ${new Date(time).getFullYear()}` : "";
  const name = names.get(days) ?? weekday.format(time) + year;
  return `${name} à\u00a0${clock.format(time)}`;
}

/** So that a photo just set to 1 day does not read "23 h". */
const TOLERANCE = 5 * MINUTE;

/**
 * Remaining time in its largest useful unit, rounded down: "2 h" for 1 h 31 would
 * promise more than what is left.
 */
function remaining(expiresAt: number, now: number) {
  const left = Math.max(0, expiresAt - now);
  const minutes = Math.ceil(left / MINUTE);
  if (minutes < 60) return { count: minutes, short: "min", long: "minute" };
  const hours = Math.floor((left + TOLERANCE) / HOUR);
  if (hours < 24) return { count: hours, short: "h", long: "heure" };
  const days = Math.floor((left + TOLERANCE) / DAY);
  return { count: days, short: "j", long: "jour" };
}

// Every number is tied to its unit by a non-breaking space.

/** "3 j", "5 h" or "12 min". */
export function formatRemaining(expiresAt: number, now: number): string {
  const { count, short } = remaining(expiresAt, now);
  return `${count}\u00a0${short}`;
}

/** "3 jours", "5 heures" or "12 minutes". */
export function formatRemainingInWords(expiresAt: number, now: number): string {
  const { count, long } = remaining(expiresAt, now);
  return plural(count, long);
}

/** For giant type: "3 jours", but "5 h" and "12 min", which must stay short. */
export function formatCountdown(expiresAt: number, now: number): string {
  return remaining(expiresAt, now).short === "j"
    ? formatRemainingInWords(expiresAt, now)
    : formatRemaining(expiresAt, now);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count}\u00a0${count > 1 ? many : one}`;
}

/** Accessible name of a photo in a list. */
export function describePhoto(
  photo: { takenAt: number; note: string },
  expiresAt: number,
  now: number,
): string {
  const parts = [
    `Photo du ${formatDateTime(photo.takenAt)}`,
    `s’efface dans ${formatRemainingInWords(expiresAt, now)}`,
    photo.note,
  ];
  return parts.filter(Boolean).join(", ");
}
