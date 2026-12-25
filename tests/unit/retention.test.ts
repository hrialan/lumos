import { describe, expect, test } from "vitest";
import {
  ALBUM_DURATIONS,
  byDeadline,
  DAY,
  DEFAULT_ALBUM_DURATION,
  DEFAULT_QUICK_DURATION,
  HOUR,
  isExpired,
  isSoon,
  needsReminder,
  placeInQuickPhotos,
  QUICK_DURATIONS,
  selectableDurations,
} from "../../src/lib/retention.ts";

const start = Date.UTC(2026, 11, 25, 12);

test.each([...QUICK_DURATIONS, ...ALBUM_DURATIONS])(
  "$label expires at its exact deadline",
  ({ ms }) => {
    expect(isExpired(start + ms, start + ms - 1)).toBe(false);
    expect(isExpired(start + ms, start + ms)).toBe(true);
  },
);

test("the offered durations are the specified ones", () => {
  expect(QUICK_DURATIONS.map(({ ms }) => ms / HOUR)).toEqual([
    1, 24, 72, 168, 720,
  ]);
  expect(ALBUM_DURATIONS.map(({ ms }) => ms / DAY)).toEqual([
    7, 30, 90, 180, 365,
  ]);
  expect(DEFAULT_QUICK_DURATION).toBe(3 * DAY);
  expect(DEFAULT_ALBUM_DURATION).toBe(90 * DAY);
});

describe("selectable durations", () => {
  const labels = (age: number) =>
    selectableDurations(ALBUM_DURATIONS, start, start + age).map(
      ({ label }) => label,
    );

  test("a 60-day-old album cannot go back to 1 week or 1 month", () => {
    expect(labels(60 * DAY)).toEqual([
      "3\u00a0mois",
      "6\u00a0mois",
      "1\u00a0an",
    ]);
  });

  test("a duration stops being selectable when it has just elapsed", () => {
    expect(labels(7 * DAY - 1)).toContain("1\u00a0semaine");
    expect(labels(7 * DAY)).not.toContain("1\u00a0semaine");
  });
});

test("a photo leaving an album restarts from the move", () => {
  const now = start + 200 * DAY;
  const placement = placeInQuickPhotos(now, 3 * DAY);
  expect(placement).toEqual({
    albumId: null,
    addedAt: now,
    expiresAt: now + 3 * DAY,
  });
  expect(selectableDurations(QUICK_DURATIONS, placement.addedAt, now)).toEqual(
    QUICK_DURATIONS,
  );
});

test("a reminder is due from 3 days before the deadline", () => {
  const deadline = start + 90 * DAY;
  expect(needsReminder(deadline, deadline - 3 * DAY - 1)).toBe(false);
  expect(needsReminder(deadline, deadline - 3 * DAY)).toBe(true);
  expect(needsReminder(deadline, deadline)).toBe(false);
});

test("the next photo to expire comes first, then the oldest", () => {
  const photo = (id: string, addedAt: number, days: number) => ({
    id,
    addedAt,
    expiresAt: addedAt + days * DAY,
  });
  const photos = [
    photo("week", start, 7),
    photo("tie, newer", start + 2 * DAY, 1),
    photo("tie, older", start, 3),
    photo("day", start, 1),
  ];
  expect(photos.sort(byDeadline).map(({ id }) => id)).toEqual([
    "day",
    "tie, older",
    "tie, newer",
    "week",
  ]);
});

test("soon is under a day for a photo, 3 days for an album", () => {
  expect(isSoon(start + DAY, start, false)).toBe(false);
  expect(isSoon(start + DAY - 1, start, false)).toBe(true);
  expect(isSoon(start + 3 * DAY + 1, start, true)).toBe(false);
  expect(isSoon(start + 3 * DAY, start, true)).toBe(true);
});
