import { expect, test } from "vitest";
import { formatRemaining } from "../../src/lib/format.ts";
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
