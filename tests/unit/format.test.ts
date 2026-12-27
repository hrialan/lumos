import { expect, test } from "vitest";
import {
  formatCountdown,
  formatDay,
  formatMoment,
  formatRemaining,
  formatRemainingInWords,
  plural,
} from "../../src/lib/format.ts";
import { DAY, HOUR } from "../../src/lib/retention.ts";

test.each([
  [3 * DAY, "3 j"],
  [3 * DAY - 1000, "3 j"],
  [DAY + HOUR, "1 j"],
  [3 * DAY - 6 * 60_000, "2 j"],
  [36 * HOUR, "1 j"],
  [DAY - 1000, "1 j"], // just set to 1 day
  [DAY - 6 * 60_000, "23 h"],
  [5 * HOUR, "5 h"],
  [2 * HOUR - 6 * 60_000, "1 h"],
  [91 * 60_000, "1 h"],
  [HOUR, "1 h"],
  [12 * 60_000, "12 min"],
  [1, "1 min"],
])("%d ms -> %s", (left, expected) => {
  expect(formatRemaining(1000 + left, 1000)).toBe(
    expected.replace(" ", "\u00a0"),
  );
});

test.each([
  [3 * DAY, "3 jours"],
  [DAY, "1 jour"],
  [5 * HOUR, "5 heures"],
  [60_000, "1 minute"],
])("%d ms -> %s", (left, expected) => {
  expect(formatRemainingInWords(1000 + left, 1000)).toBe(
    expected.replace(" ", "\u00a0"),
  );
});

test("the giant time spells out days only", () => {
  expect(formatCountdown(3 * DAY, 0)).toBe("3\u00a0jours");
  expect(formatCountdown(21 * HOUR, 0)).toBe("21\u00a0h");
  expect(formatCountdown(12 * 60_000, 0)).toBe("12\u00a0min");
});

test("counts agree with their noun", () => {
  expect(plural(0, "photo")).toBe("0\u00a0photo");
  expect(plural(1, "photo")).toBe("1\u00a0photo");
  expect(plural(2, "photo n’a", "photos n’ont")).toBe("2\u00a0photos n’ont");
});

test("a close day is named, a far one has its year", () => {
  const now = new Date(2026, 11, 25, 14, 20).getTime();
  const at = (...date: [number, number, number, number, number]) =>
    formatMoment(new Date(...date).getTime(), now);
  expect(at(2026, 11, 25, 9, 12)).toBe("aujourd’hui à\u00a009:12");
  expect(at(2026, 11, 24, 23, 59)).toBe("hier à\u00a023:59");
  expect(at(2026, 11, 26, 0, 0)).toBe("demain à\u00a000:00");
  expect(at(2026, 11, 28, 14, 20)).toBe("lundi 28 décembre à\u00a014:20");
  expect(at(2024, 6, 1, 8, 5)).toBe("lundi 1 juillet 2024 à\u00a008:05");
  expect(formatDay(new Date(2027, 1, 24).getTime(), now)).toBe("24 février");
  expect(formatDay(now + 365 * DAY, now)).toBe("25 décembre 2027");
});
