// Where the names go on the globe. Names never touch each other: when two would, the smaller supplier's is dropped.
import type { Drawn } from "./routes.ts";

/** An arrow with the two places it joins. */
type Joining = Drawn & { from?: string; to?: string };

export type Box = { x: number; y: number; width: number; height: number };
/** Where a place has its dot or its ring. */
export type Spot = { id: string; x: number; y: number };
/** `x` and `y` are the dot it belongs to. */
export type Name = Spot & {
  width: number;
  height: number;
  /** The way its arrow runs from the dot. The name goes on the other side if it can. */
  arrow: [number, number];
  /** The way to the open sea, for an island beside a continent. On the other side, its name would be on another country. */
  sea?: readonly [number, number];
  /** Its place is behind the globe. `x` and `y` are where its arrow passes the edge, and its name goes outside. */
  hidden?: boolean;
  /** It has a ring instead of a dot, and a ring is wider. */
  ring?: boolean;
  /** The most it may cost, if that is not the same as for the others. */
  most?: number;
};
export type Placed = Box & { id: string; spot: number; hidden?: boolean };

/** Right, below right, below, and so on around the dot. */
const SIDES = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
/** Every spot a name can take: close to the middle of its dot, or a little farther out. */
const CLOSE = 9;
const SPOTS = [CLOSE, 17].flatMap((gap) => SIDES.map((side) => ({ side, gap })));
/** Every spot outside the globe: this many px along the edge from where the arrow passes it, and this far out. */
const ALONG = [0, 8, -8, 16, -16, 24, -24, 32, -32, 40, -40];
const OUT = 5;
/** How much farther from its middle the edge of a ring is than that of a dot. */
const RING = 3;
/** What it costs to stand beside the wrong dot, or on the wrong arrow. */
export const MISTAKEN = 50;
/** So many px of another place's arrow may lie under a name before it looks like the name of that arrow. */
const GRAZE = 4;
/** Where a name starts, along one axis: before its dot, across it or after it. */
const start = (side: number, size: number, gap: number) => (side > 0 ? gap : side < 0 ? -gap - size : -size / 2);

const touch = (a: Box, b: Box, room: number) =>
  a.x < b.x + b.width + room && b.x < a.x + a.width + room && a.y < b.y + b.height + room && b.y < a.y + a.height + room;

/** How many px of an arrow lie under a box, or right beside it. */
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

/** How far a box is from a point. */
const away = ({ x, y, width, height }: Box, px: number, py: number) => Math.hypot(Math.max(x - px, 0, px - x - width), Math.max(y - py, 0, py - y - height));
/** The nearest and the farthest a box comes to the middle of the globe. */
function reach(box: Box): [number, number] {
  const { x, y, width, height } = box;
  return [away(box, 0, 0), Math.hypot(Math.max(Math.abs(x), Math.abs(x + width)), Math.max(Math.abs(y), Math.abs(y + height)))];
}

type Around = {
  arrows: Joining[];
  /** The whole world has so many arrows that every name lies on some. Nobody reads those as the names of the arrows. */
  world?: boolean;
  /** Both ends of every arrow, with the place that each belongs to. */
  ends: Spot[];
  /** The dots and rings that have no name. */
  nameless: Spot[];
  /** Where no name may go, except the name of the place that it belongs to. */
  blocked: (Box & { id: string })[];
  frame: Box;
  /** The globe's, in px. */
  radius: number;
  /** A name that costs more than this is left out: 5 is about 40 px of arrows covered. */
  most: number;
};

type Try = Box & { /** Its number, to know it again. */ spot: number; gap: number; cost: number };

/** Around a dot. The best is right across from its arrow, and the worst on top of it. */
const beside = (name: Name): Try[] =>
  SPOTS.map(({ side: [sx, sy], gap: far }, spot) => {
    const gap = far + (name.ring ? RING : 0);
    const corner = sx && sy ? Math.SQRT1_2 : 1;
    const along = ([x, y]: readonly [number, number]) => corner * (sx * x + sy * y);
    return {
      x: name.x + start(sx, name.width, gap * corner),
      y: name.y + start(sy, name.height, gap * corner),
      width: name.width,
      height: name.height,
      spot,
      gap,
      cost: 1 + along(name.arrow) - (name.sea ? 1.2 * along(name.sea) : 0) + (far > CLOSE ? 0.3 : 0),
    };
  });

/** Outside the globe. On the map it would name the country that it stands on. */
const outside = ({ x, y, width, height }: Name, radius: number): Try[] =>
  ALONG.map((far, n) => {
    const way = Math.atan2(y, x) + far / radius;
    const [c, s] = [Math.cos(way), Math.sin(way)];
    const out = radius + OUT + (Math.abs(c) * width + Math.abs(s) * height) / 2;
    return { x: c * out - width / 2, y: s * out - height / 2, width, height, spot: SPOTS.length + n, gap: OUT, cost: Math.abs(far) / 20 };
  });

/** The spots that a name could take, the best first. `all` are the places it could be taken for, the largest first. */
function spotsFor(name: Name, all: (Spot & { hidden?: boolean })[], { arrows, world, ends, blocked, frame, radius }: Around, kept?: number): Try[] {
  // Dots that touch look like one place. The largest names it.
  const smaller = all.slice(all.indexOf(name) + 1).filter((o) => Math.hypot(o.x - name.x, o.y - name.y) < CLOSE);
  const others = all.filter((o) => o.id !== name.id && !smaller.includes(o));
  const needed = (name.most ?? 0) >= MISTAKEN;
  return (name.hidden ? outside(name, radius) : beside(name)).flatMap((box) => {
    const inside =
      box.x >= frame.x && box.y >= frame.y && box.x + box.width <= frame.x + frame.width && box.y + box.height <= frame.y + frame.height;
    if (!inside || blocked.some((other) => other.id !== name.id && touch(box, other, 3))) return [];
    const [least, most] = reach(box);
    const under = arrows.map((a) => ({ px: covers(box, a), own: a.from === name.id || a.to === name.id }));
    const covered = under.reduce((sum, a) => sum + a.px, 0);
    // Another place's arrow that ends nearer than its own would look like the one it names.
    const wrong = new Set(ends.filter((e) => e.id !== name.id && touch(box, { x: e.x, y: e.y, width: 0, height: 0 }, box.gap - 1)).map((e) => e.id)).size;
    // Beside the dot of another place, it would name that one. Nothing it could cover is as bad. Arrows from behind the
    // globe can pass its edge at one point, and there two names belong together.
    const mistaken = others.some((o) => away(box, o.x, o.y) < box.gap + (o.hidden && name.hidden ? -3 : 3)) ? MISTAKEN : 0;
    // On another place's arrow it would name that arrow. Only one that has to be there may, if its own dot is beside it.
    const astray = !world && under.some((a) => !a.own && a.px > GRAZE) ? (needed && !name.hidden ? 10 : MISTAKEN) : 0;
    const edge = least < radius && most > radius ? 1.5 : 0;
    return [{ ...box, cost: box.cost + (covered ? 0.6 + covered * 0.1 : 0) + wrong * 1.5 + mistaken + astray + edge - (kept === box.spot ? 0.8 : 0) }];
  }).sort((a, b) => a.cost - b.cost);
}

/**
 * `names` comes most important first. A name covers an arrow, the globe's edge or another place's end only when there
 * is no better spot. `keep` holds the spots chosen last time, so that names don't hop around while the globe turns.
 */
export function placeNames(names: Name[], around: Around, keep = new Map<string, number>()): Placed[] {
  const all = [...names, ...around.nameless];
  const spots = names.map((name) => spotsFor(name, all, around, keep.get(name.id)).filter((s) => s.cost < (name.most ?? around.most)));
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
    return s ? [{ id: name.id, x: s.x, y: s.y, width: s.width, height: s.height, spot: s.spot, hidden: name.hidden }] : [];
  });
}
