import { expect, test } from "vitest";
import { matches } from "../../src/lib/search.ts";

const fields = ["Clés du bureau", "Rue Oberkampf", "25 décembre 2026"];

test.each([
  ["cles bureau", true],
  ["CLÉS", true],
  ["cle\u0301s", true],
  ["bureau clés", true],
  ["  bureau  ", true],
  ["cles oberkampf", true],
  ["decembre", true],
  ["cles garage", false],
  ["", true],
])("%j -> %s", (query, expected) => {
  expect(matches(query, fields)).toBe(expected);
});

test("typographic variants are equivalent", () => {
  expect(matches("d'entree", ["Rayure porte d’entrée"])).toBe(true);
  expect(matches("soeur", ["Cadeau sœur"])).toBe(true);
});
