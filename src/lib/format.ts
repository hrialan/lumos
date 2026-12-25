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

/** "Aujourd’hui, 09:12", or the full date and time for another day. */
export function formatMoment(time: number, now: number): string {
  if (formatDate(time) !== formatDate(now)) return formatDateTime(time);
  return `Aujourd’hui, ${clock.format(time)}`;
}

/** Remaining time in its largest useful unit. */
function remaining(expiresAt: number, now: number) {
  const left = Math.max(0, expiresAt - now);
  const minutes = Math.ceil(left / MINUTE);
  if (minutes < 60) return { count: minutes, short: "min", long: "minute" };
  const hours = Math.round(left / HOUR);
  if (hours < 24) {
    return { count: Math.max(1, hours), short: "h", long: "heure" };
  }
  return { count: Math.round(left / DAY), short: "j", long: "jour" };
}

/** "3 j", "5 h" or "12 min". */
export function formatRemaining(expiresAt: number, now: number): string {
  const { count, short } = remaining(expiresAt, now);
  return `${count} ${short}`;
}

/** "3 jours", "5 heures" or "12 minutes". */
export function formatRemainingInWords(expiresAt: number, now: number): string {
  const { count, long } = remaining(expiresAt, now);
  return plural(count, long);
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count > 1 ? many : one}`;
}
