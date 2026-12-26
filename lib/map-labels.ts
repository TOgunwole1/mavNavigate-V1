import type { Building } from './campus-model.ts';

/** "Life Sciences Building" reads "Life Sciences" on the map, as in the designs. */
export function labelText(name: string) {
  const short = name.replace(/ Building$/, '');
  return short.includes(' ') ? short : name;
}

const RANKS: Record<string, number> = {
  student: 0,
  academic: 1,
  venue: 1,
  athletic: 2,
  recreation: 2,
  dining: 2,
  admin: 3,
  residential: 4,
};

/** Named buildings, the ones people look for first at the front. */
export function labelOrder(buildings: Building[]) {
  const rank = (building: Building) => RANKS[building.type] ?? 5;
  return buildings
    .filter((building) => !building.generic)
    .sort((a, b) => rank(a) - rank(b) || b.height_m - a.height_m);
}

/** `x` and `y` are its center. */
export type Box = { x: number; y: number; width: number; height: number };
export type LabelBox = Box & { id: number };

/** Whether two boxes overlap or are closer than `gap`. */
export const touching = (a: Box, b: Box, gap: number) =>
  Math.abs(a.x - b.x) <= (a.width + b.width) / 2 + gap &&
  Math.abs(a.y - b.y) <= (a.height + b.height) / 2 + gap;

/**
 * Which labels fit without touching. Boxes come most important first and are centered on x and y.
 * Labels already showing go first, so they don't blink in and out as the map moves.
 */
export function chooseLabels(
  boxes: LabelBox[],
  showing: ReadonlySet<number>,
  { most, gap }: { most: number; gap: number }
): number[] {
  const kept: LabelBox[] = [];
  const queue = [
    ...boxes.filter((box) => showing.has(box.id)),
    ...boxes.filter((box) => !showing.has(box.id)),
  ];
  for (const box of queue) {
    if (kept.length === most) break;
    if (!kept.some((other) => touching(box, other, gap))) kept.push(box);
  }
  return kept.map((box) => box.id).sort((a, b) => a - b);
}
