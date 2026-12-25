import { expect, test } from "vitest";
import {
  formatMoment,
  formatRemaining,
  formatRemainingInWords,
} from "../../src/lib/format.ts";
import { DAY, HOUR } from "../../src/lib/retention.ts";

test.each([
  [3 * DAY, "3 j"],
  [3 * DAY - 1000, "3 j"],
  [DAY + HOUR, "1 j"],
  [5 * HOUR, "5 h"],
  [HOUR, "1 h"],
  [12 * 60_000, "12 min"],
  [1, "1 min"],
])("%d ms -> %s", (left, expected) => {
  expect(formatRemaining(1000 + left, 1000)).toBe(expected);
});

test.each([
  [3 * DAY, "3 jours"],
  [DAY, "1 jour"],
  [5 * HOUR, "5 heures"],
  [60_000, "1 minute"],
])("%d ms -> %s", (left, expected) => {
  expect(formatRemainingInWords(1000 + left, 1000)).toBe(expected);
});

test("a photo of the day shows its time only", () => {
  const now = new Date(2026, 11, 25, 18).getTime();
  const morning = new Date(2026, 11, 25, 9, 12).getTime();
  expect(formatMoment(morning, now)).toBe("Aujourd’hui, 09:12");
  expect(formatMoment(morning - DAY, now)).toBe("24 décembre 2026 à 09:12");
});
