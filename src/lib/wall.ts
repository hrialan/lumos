export type TileSize = "hero" | "wide" | "half" | "third";

/**
 * Size of a photo of the wall. It depends on the rank only, so nothing moves
 * while time passes, and leaves no hole whatever the number of photos.
 */
export function tileSize(index: number, count: number): TileSize {
  if (index === 0) return "hero";
  if (count === 2) return "wide";
  return index < 3 ? "half" : "third";
}
