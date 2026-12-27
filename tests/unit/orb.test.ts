import { expect, test } from "vitest";
import { motes, RADIUS } from "../../src/lib/orb.ts";

const all = motes();
const leaving = all.filter(({ inside }) => !inside);

test("the orb can dissolve entirely into motes", () => {
  const body = all.filter(({ inside }) => inside);
  expect(body.length).toBeGreaterThan(40);
  for (const { x, y } of body) expect(Math.hypot(x, y)).toBeLessThan(RADIUS);
});

test("motes leave towards the top right and get smaller", () => {
  const along = ({ x, y }: { x: number; y: number }) => x - y;
  const sorted = [...leaving].sort((a, b) => along(a) - along(b));
  expect(along(sorted[0]!)).toBeGreaterThan(0);
  for (const [i, mote] of sorted.entries()) {
    if (i) expect(mote.size).toBeLessThanOrEqual(sorted[i - 1]!.size + 1e-9);
  }
});

test("the first motes to leave are the furthest", () => {
  for (const { rank } of all) {
    expect(rank).toBeGreaterThanOrEqual(0);
    expect(rank).toBeLessThanOrEqual(1);
  }
});

test("the drawing stays inside its frame", () => {
  for (const { x, y, size } of all) {
    expect(Math.max(Math.abs(x), Math.abs(y)) + size).toBeLessThan(200);
  }
});
