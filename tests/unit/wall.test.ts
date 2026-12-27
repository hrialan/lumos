import { expect, test } from "vitest";
import { tileSize } from "../../src/lib/wall.ts";

test.each([
  [0, []],
  [1, ["hero"]],
  [2, ["hero", "wide"]],
  [3, ["hero", "half", "half"]],
  [4, ["hero", "half", "half", "third"]],
])("sizes of %d photos", (count, sizes) => {
  expect(Array.from({ length: count }, (_, i) => tileSize(i, count))).toEqual(
    sizes,
  );
});
