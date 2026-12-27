import { expect, test } from "vitest";
import { tileSize } from "../../src/lib/wall.ts";

test.each([
  [0, []],
  [1, ["hero"]],
  [2, ["hero", "wide"]],
  [3, ["hero", "half", "half"]],
  [4, ["hero", "third", "third", "third"]],
  [5, ["hero", "half", "half", "half", "half"]],
  [6, ["hero", "half", "half", "third", "third", "third"]],
])("sizes of %d photos", (count, sizes) => {
  expect(Array.from({ length: count }, (_, i) => tileSize(i, count))).toEqual(
    sizes,
  );
});

test("every row of the wall is full", () => {
  const columns = { hero: 6, wide: 6, half: 3, third: 2 };
  for (let count = 1; count < 40; count++) {
    let filled = 0;
    for (let i = 0; i < count; i++) {
      filled += columns[tileSize(i, count)];
      expect(filled % 6 || 6).toBeGreaterThanOrEqual(
        columns[tileSize(i, count)],
      );
    }
    expect(filled % 6, `${count} photos`).toBe(0);
  }
});
