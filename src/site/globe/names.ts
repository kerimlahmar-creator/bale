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
  /** It has a ring around its dot, which is easy enough to find. */
  ring?: boolean;
};
export type Placed = Box & {
  id: string;
  spot: number;
  hidden?: boolean;
  /** A short line from its dot to it, when another arrow comes nearer to it than its own. */
  lead?: { x: number; y: number; length: number; angle: number };
};

/** Right, below right, below, and so on around the dot. */
const SIDES = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
/** Every spot a name can take: close to the middle of its dot, or a little farther out. */
const SPOTS = [10, 18].flatMap((gap) => SIDES.map((side) => ({ side, gap })));
/** Where a name starts, along one axis: before its dot, across it or after it. */
const start = (side: number, size: number, gap: number) => (side > 0 ? gap : side < 0 ? -gap - size : -size / 2);

const touch = (a: Box, b: Box, room: number) =>
  a.x < b.x + b.width + room && b.x < a.x + a.width + room && a.y < b.y + b.height + room && b.y < a.y + a.height + room;

/** How many px of an arrow lie under a box, or within `room` px of it. */
function covers({ x, y, width, height }: Box, { lines, width: wide, head }: Drawn, room = wide / 2 + 2): number {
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
  /** With the places they join. */
  arrows: (Drawn & { from: string; to: string })[];
  /** Both ends of every arrow, with the place that each belongs to. */
  ends: { id: string; x: number; y: number }[];
  /** Where no name may go, except the name of the place that it belongs to. */
  blocked: (Box & { id: string })[];
  frame: Box;
  /** The globe's, in px. */
  radius: number;
  /** A name that costs more than this is left out, unless it is the first: 5 is about 40 px of arrows covered. */
  most: number;
};

/** The spots that a name could take, the best first. */
function spotsFor(name: Name, { arrows, ends, blocked, frame, radius }: Around, kept?: number) {
  return SPOTS.flatMap(({ side: [sx, sy], gap }, spot) => {
    const corner = sx && sy ? Math.SQRT1_2 : 1;
    const box = {
      x: name.x + start(sx, name.width, gap * corner),
      y: name.y + start(sy, name.height, gap * corner),
      width: name.width,
      height: name.height,
    };
    const inside =
      box.x >= frame.x && box.y >= frame.y && box.x + box.width <= frame.x + frame.width && box.y + box.height <= frame.y + frame.height;
    const [near, far] = reach(box);
    if (!inside || blocked.some((other) => other.id !== name.id && touch(box, other, 3)) || (name.hidden && near < radius - 6)) return [];
    const covered = arrows.reduce((sum, a) => sum + covers(box, a), 0);
    // Another place's arrow that ends nearer than its own would look like the one it names.
    const wrong = new Set(ends.filter((e) => e.id !== name.id && touch(box, { x: e.x, y: e.y, width: 0, height: 0 }, gap - 1)).map((e) => e.id)).size;
    // 0 when it is right across from its arrow, 2 when it lies on top of it.
    const across = 1 + sx * corner * name.arrow[0] + sy * corner * name.arrow[1];
    const edge = near < radius && far > radius ? 0.4 : 0;
    const cost = across + (covered ? 0.6 + covered * 0.1 : 0) + wrong * 1.5 + edge + (gap > 10 ? 0.3 : 0) - (kept === spot ? 0.8 : 0);
    return [{ ...box, spot, cost }];
  }).sort((a, b) => a.cost - b.cost);
}

/** From a dot to the nearest point of its name. A ring is easy to find, so a name beside one needs no line. */
function leadTo({ id, x, y, ring, hidden }: Name, box: Box, { arrows, ends }: Around): Placed["lead"] {
  const dx = Math.max(box.x, Math.min(x, box.x + box.width)) - x;
  const dy = Math.max(box.y, Math.min(y, box.y + box.height)) - y;
  const length = Math.hypot(dx, dy);
  const nearer = (e: { id: string; x: number; y: number }) => e.id !== id && touch(box, { x: e.x, y: e.y, width: 0, height: 0 }, length - 1);
  const unclear = ends.some(nearer) || arrows.some((a) => a.from !== id && a.to !== id && covers(box, a, length - 1) > 0);
  return unclear && !ring && !hidden ? { x, y, length, angle: Math.atan2(dy, dx) } : undefined;
}

/**
 * `names` comes most important first. A name covers an arrow, the globe's edge or another place's end only when there
 * is no better spot. `keep` holds the spots chosen last time, so that names don't hop around while the globe turns.
 */
export function placeNames(names: Name[], around: Around, keep = new Map<string, number>()): Placed[] {
  const spots = names.map((name, n) => spotsFor(name, around, keep.get(name.id)).filter((s) => !n || s.cost < around.most));
  let at: ((typeof spots)[number][number] | undefined)[] = names.map(() => undefined);
  const inTheWay = (box: Box, of: typeof at, me: number) => of.flatMap((other, n) => (other && n !== me && touch(box, other, 3) ? [n] : []));
  const settle = (of: typeof at, n: number) => (of[n] = spots[n]!.find((s) => !inTheWay(s, of, n).length));
  names.forEach((_, n) => settle(at, n));

  // Once more around: a name takes a better spot if the ones in the way can make room for less than it gains.
  const cost = (of: typeof at, all: number[]) => all.reduce((sum, n) => sum + (of[n]?.cost ?? 99), 0);
  for (let round = 0; round < 2; round++) {
    names.forEach((_, n) => {
      for (const spot of spots[n]!) {
        if (at[n] && spot.cost > at[n].cost - 0.2) break;
        const others = inTheWay(spot, at, n);
        const next = at.map((s, k) => (k === n ? spot : others.includes(k) ? undefined : s));
        others.forEach((k) => settle(next, k));
        if (others.every((k) => next[k]) && cost(next, [n, ...others]) < cost(at, [n, ...others]) - 0.2) {
          at = next;
          break;
        }
      }
    });
  }
  return names.flatMap((name, n) => {
    const s = at[n];
    return s ? [{ x: s.x, y: s.y, width: s.width, height: s.height, spot: s.spot, id: name.id, hidden: name.hidden, lead: leadTo(name, s, around) }] : [];
  });
}
