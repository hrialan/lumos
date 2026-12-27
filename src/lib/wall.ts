export type TileSize = "hero" | "wide" | "half" | "third";

/**
 * Size of a photo of the wall. Rows of two, then of three: sizes never grow with
 * the rank, and leave no hole whatever the number of photos. They do not depend
 * on the time left, so nothing moves while it passes.
 */
export function tileSize(index: number, count: number): TileSize {
  if (index === 0) return "hero";
  if (count === 2) return "wide";
  const halves = [0, 4, 2][(count - 1) % 3]!;
  return index <= halves ? "half" : "third";
}
