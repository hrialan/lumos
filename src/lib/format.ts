import { DAY, HOUR } from "./retention.ts";

const MINUTE = 60_000;

const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });
const dateTime = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "short",
});

export const formatDate = (time: number) => date.format(time);
export const formatDateTime = (time: number) => dateTime.format(time);

/** Remaining time in its largest useful unit: "3 j", "5 h" or "12 min". */
export function formatRemaining(expiresAt: number, now: number): string {
  const left = Math.max(0, expiresAt - now);
  const minutes = Math.ceil(left / MINUTE);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(left / HOUR);
  if (hours < 24) return `${Math.max(1, hours)} h`;
  return `${Math.round(left / DAY)} j`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count > 1 ? many : one}`;
}
