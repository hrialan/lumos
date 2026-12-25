import { describe, expect, it } from "vitest";
import {
  compareLibraryTimes,
  matchesPhoto,
  matchesTerms,
  searchTerms,
} from "../../src/domain/library";
import {
  addedDeadline,
  DAY,
  isExpired,
  photoDeadline,
} from "../../src/domain/retention";

describe("retention", () => {
  const created = Date.parse("2026-03-28T12:00:00+01:00");

  it("uses fixed 24-hour days across the spring daylight-saving transition", () => {
    expect(addedDeadline(created, 1)).toBe(
      Date.parse("2026-03-29T13:00:00+02:00"),
    );
    expect(addedDeadline(created, 3 / 24)).toBe(created + 3 * 3_600_000);
  });

  it("expires at the exact deadline and preserves an absent deadline", () => {
    const deadline = addedDeadline(created, 1);
    expect(isExpired(deadline, deadline - 1)).toBe(false);
    expect(isExpired(deadline, deadline)).toBe(true);
    expect(isExpired(deadline, deadline + 1)).toBe(true);
    expect(isExpired(undefined, deadline)).toBe(false);
    expect(isExpired(0, deadline)).toBe(true);
  });

  it("caps dated album membership at 30 days from the original addition", () => {
    const now = created + 29 * DAY;
    const photo = { created, expires: created + 3 * DAY };
    expect(photoDeadline(photo, { expires: now + 30 * DAY })).toBe(now + DAY);
    expect(photoDeadline(photo, { expires: now + 1 })).toBe(now + 1);
    expect(photoDeadline(photo, {})).toBe(photo.expires);
    expect(photoDeadline(photo, null)).toBe(photo.expires);
  });
});

describe("library matching and order", () => {
  it("matches every term across details and the displayed date, ignoring case and accents", () => {
    const photo = {
      title: "Clés",
      place: "Bureau",
      note: "Étage",
      name: "IMG-01.png",
      album: { id: "album", name: "Départ", created: 0 },
    };
    const displayedDate = "2 déc., 10:00";
    expect(
      matchesPhoto(
        photo,
        displayedDate,
        searchTerms("  cles BUREAU   étage img-01 départ déc  "),
      ),
    ).toBe(true);
    expect(matchesPhoto(photo, displayedDate, searchTerms("cles perdu"))).toBe(
      false,
    );
    expect(matchesTerms("Départ", searchTerms("depart"))).toBe(true);
    expect(matchesTerms("Départ", searchTerms("cles"))).toBe(false);
  });

  it("keeps input order for ties and puts undated albums after dated ones by expiry", () => {
    const input = [
      { id: "one", created: 2 },
      { id: "two", created: 2, expires: 5 },
      { id: "three", created: 1, expires: 5 },
      { id: "four", created: 0 },
    ];
    const order = (mode: number) =>
      [...input]
        .sort((a, b) => compareLibraryTimes(mode, a, b))
        .map(({ id }) => id);
    expect(order(0)).toEqual(["one", "two", "three", "four"]);
    expect(order(1)).toEqual(["four", "three", "one", "two"]);
    expect(order(2)).toEqual(["two", "three", "one", "four"]);
  });
});
