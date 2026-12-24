// Where the box with an arrow's numbers goes: near the pointer, but not over the arrow, or over the names at its ends.
import type { Box } from "./names.ts";
import type { Picture } from "./picture.ts";

/** It stays this far from the edges of the globe's box. */
const EDGE = 6;
/** What it costs to cover all of the arrow, one of the two names, or to be a pixel away from the pointer. */
const COST = { arrow: 200, name: 40, pixel: 0.2 };

const meets = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const wider = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, width: b.width + 2 * by, height: b.height + 2 * by });

/** All places are in pixels from the middle of a globe's box that is `room` large. The result is the corner at the top left. */
export function aside(id: string, at: { x: number; y: number }, own: { width: number; height: number }, room: { width: number; height: number }, { arrows, names }: Pick<Picture, "arrows" | "names">): { x: number; y: number } {
  const arrow = arrows.find((a) => a.id === id);
  const points = (arrow?.lines ?? []).flatMap((line) => line.flatMap((x, n) => (n % 2 ? [] : [[x, line[n + 1]!] as const])));
  const ends = names.filter((n) => n.id === arrow?.from || n.id === arrow?.to);
  const [across, down] = [room.width / 2 - EDGE - own.width, room.height / 2 - EDGE - own.height];
  const inside = ([x, y]: readonly [number, number]): Box => ({ ...own, x: Math.max(EDGE - room.width / 2, Math.min(across, x)), y: Math.max(EDGE - room.height / 2, Math.min(down, y)) });

  // Over the pointer first, where such a box usually is. Then under it, beside it, and the four corners.
  const { width: w, height: h } = own;
  const spots = ([
    [at.x - w / 2, at.y - h - 12], [at.x - w / 2, at.y + 20],
    ...[-w - 16, 16].flatMap((x) => [-h - 8, -h / 2, 8].map((y) => [at.x + x, at.y + y] as const)),
    ...[-1e4, 1e4].flatMap((x) => [-1e4, 1e4].map((y) => [x, y] as const)),
  ] as const).map(inside);
  const cost = (box: Box) => {
    const near = wider(box, 5);
    const covered = points.filter(([x, y]) => x > near.x && x < near.x + near.width && y > near.y && y < near.y + near.height).length;
    const far = Math.hypot(box.x + w / 2 - at.x, box.y + h / 2 - at.y);
    return COST.arrow * (covered / (points.length || 1)) + COST.name * ends.filter((n) => meets(n, box)).length + COST.pixel * far;
  };
  return spots.map((box) => ({ box, cost: cost(box) })).reduce((a, b) => (b.cost < a.cost ? b : a)).box;
}
