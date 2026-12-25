import { DAY, DURATION_OPTIONS } from "../domain/retention.ts";

export function days(value: number) {
  if (value < 1) return Math.round(value * 24) + " h";
  return value === 1 ? "1 jour" : value + " jours";
}

export function count(value: number) {
  return value + " photo" + (value > 1 ? "s" : "");
}

export function date(value: number) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function remaining(expires: number, now = Date.now()) {
  const ms = expires - now;
  if (ms > DAY) return days(Math.ceil(ms / DAY));
  if (ms > 3_600_000) return Math.ceil(ms / 3_600_000) + " h";
  return Math.max(1, Math.ceil(ms / 60_000)) + " min";
}

export function durationOptions(selected: number) {
  return DURATION_OPTIONS.map(
    (value) =>
      `<option value="${value}" ${selected === value ? "selected" : ""}>${days(value)}</option>`,
  ).join("");
}
