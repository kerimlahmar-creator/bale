// Where the names go on the globe. Names never touch each other: when two would, the smaller supplier's is dropped.
import type { Drawn } from "./routes.ts";

export type Box = { x: number; y: number; width: number; height: number };
export type Name = {
  id: string;
  /** The dot it belongs to. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The way its arrow runs from the dot. The name goes on the other side if it can. */
  arrow: [number, number];
  /** Its place is behind the globe, so it has no dot and its name stays off the globe. */
  hidden?: boolean;
};
export type Placed = Box & { id: string; spot: number; hidden?: boolean };

/** Right, below right, below, and so on around the dot. */
const SIDES = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
/** Every spot a name can take: close to the middle of its dot, or a little farther out. */
const SPOTS = [10, 18].flatMap((gap) => SIDES.map((side) => ({ side, gap })));
/** Where a name starts, along one axis: before its dot, across it or after it. */
const start = (side: number, size: number, gap: number) => (side > 0 ? gap : side < 0 ? -gap - size : -size / 2);

const touch = (a: Box, b: Box, room: number) =>
  a.x < b.x + b.width + room && b.x < a.x + a.width + room && a.y < b.y + b.height + room && b.y < a.y + a.height + room;

/** How many px of an arrow a name would cover. */
function covers({ x, y, width, height }: Box, { lines, width: wide, head }: Drawn): number {
  const room = wide / 2 + 2;
  let sum = 0;
  for (const line of head ? [...lines, head] : lines) {
    for (let n = 2; n < line.length; n += 2) {
      const [ax, ay, bx, by] = [line[n - 2]!, line[n - 1]!, line[n]!, line[n + 1]!];
      const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
      if (mx > x - room && mx < x + width + room && my > y - room && my < y + height + room) sum += Math.hypot(bx - ax, by - ay);
    }
  }
  return sum;
}

/** The nearest and the farthest a box comes to the middle of the globe. */
function reach({ x, y, width, height }: Box): [number, number] {
  const near = Math.hypot(Math.max(x, 0, -x - width), Math.max(y, 0, -y - height));
  return [near, Math.hypot(Math.max(Math.abs(x), Math.abs(x + width)), Math.max(Math.abs(y), Math.abs(y + height)))];
}

type Around = {
  arrows: Drawn[];
  /** Where no name may go. */
  blocked: Box[];
  frame: Box;
  /** The globe's, in px. */
  radius: number;
};

/**
 * `names` comes most important first. A name covers an arrow, the globe's edge or another place's dot only when there
 * is no better spot. `keep` holds the spots chosen last time, so that names don't hop around while the globe turns.
 */
export function placeNames(names: Name[], { arrows, blocked, frame, radius }: Around, keep = new Map<string, number>()): Placed[] {
  const placed: Placed[] = [];
  for (const name of names) {
    let best: Placed | undefined;
    let least = Infinity;
    SPOTS.forEach(({ side: [sx, sy], gap }, spot) => {
      const corner = sx && sy ? Math.SQRT1_2 : 1;
      const [ux, uy] = [sx * corner, sy * corner];
      const box = {
        x: name.x + start(sx, name.width, gap * corner),
        y: name.y + start(sy, name.height, gap * corner),
        width: name.width,
        height: name.height,
      };
      const inside =
        box.x >= frame.x && box.y >= frame.y && box.x + box.width <= frame.x + frame.width && box.y + box.height <= frame.y + frame.height;
      if (!inside || [...placed, ...blocked].some((other) => touch(box, other, 3))) return;
      const [near, far] = reach(box);
      if (name.hidden && near < radius - 6) return;
      const covered = arrows.reduce((sum, a) => sum + covers(box, a), 0);
      const dots = names.filter((n) => n !== name && !n.hidden && touch(box, { x: n.x, y: n.y, width: 0, height: 0 }, 9)).length;
      // 0 when it is right across from its arrow, 2 when it lies on top of it.
      const across = 1 + ux * name.arrow[0] + uy * name.arrow[1];
      const edge = near < radius && far > radius ? 0.4 : 0;
      const cost = across + (covered ? 0.6 + covered * 0.1 : 0) + dots * 1.5 + edge + (gap > 10 ? 0.3 : 0) - (keep.get(name.id) === spot ? 0.8 : 0);
      if (cost < least) [least, best] = [cost, { ...box, id: name.id, spot, hidden: name.hidden }];
    });
    if (best) placed.push(best);
  }
  return placed;
}
