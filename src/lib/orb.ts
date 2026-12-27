// The motes of light that leave the orb, laid out like the seeds of a sunflower.

export const RADIUS = 92;

export interface Mote {
  x: number;
  y: number;
  size: number;
  /** Hidden by the orb, until it dissolves. */
  inside: boolean;
  /** 0 for the first motes to leave, 1 for the last. */
  rank: number;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SPACING = 9.6;
const COUNT = 390;
/** Towards the top right, where the ring has run out. */
const DIRECTION = -Math.PI / 4;
/** Distances along that direction: the orb frays, then the last mote. */
const EDGE = 26;
const END = 186;

/** Positions are relative to the centre of the orb. */
export function motes(): Mote[] {
  const list: Mote[] = [];
  for (let i = 1; i <= COUNT; i++) {
    const distance = SPACING * Math.sqrt(i);
    const angle = i * GOLDEN_ANGLE;
    const along = distance * Math.cos(angle - DIRECTION);
    const across = Math.abs(distance * Math.sin(angle - DIRECTION));
    const progress = (along - EDGE) / (END - EDGE);
    const inside = progress < 0;
    if (inside ? distance > RADIUS - 4 : across > RADIUS * (1 - progress / 2)) {
      continue;
    }
    if (!inside && distance > RADIUS - 4 && along < EDGE + 34) continue;
    list.push({
      x: distance * Math.cos(angle),
      y: distance * Math.sin(angle),
      size: inside ? 5.4 : 5.4 * (1 - progress) ** 1.35 + 0.7,
      inside,
      rank: (END - along) / (END + RADIUS),
    });
  }
  return list;
}
