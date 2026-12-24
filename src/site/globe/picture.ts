// Works out everything the globe shows from one angle, in pixels from its middle. The flat globe and the live one
// both draw exactly this, so nothing jumps when one takes over from the other.
import type { Country } from "../../data/format.ts";
import type { Color } from "../places.ts";
import type { Shape } from "./land.ts";
import { MISTAKEN, placeNames, type Name, type Placed, type Spot } from "./names.ts";
import { arc, back, finish, LEAST, seen, spread, widthOf, type Drawn, type Line, type Scale } from "./routes.ts";
import { apply, onBall, turnTo, type Look, type Middle, type Turn, type Vec } from "./sphere.ts";
import { groupBy } from "../../model/group.ts";

/** One arrow, as plain data. `amount` is in tonnes or dollars. */
export type Route = { id: string; from: string; to: string; amount: number; color: Color; dashed?: boolean };
export type Widths = Record<string, number>;
/**
 * A name to write beside a place. `ring` marks a place that also resells. `small` is only written if it is behind the
 * globe. `most` is what it may cost (names.ts), for one that has to be there.
 */
export type Label = { id: string; width: number; ring?: boolean; small?: boolean; most?: number };

/** The sea is to the east of these, and to the south too of Sri Lanka. North is up on this globe. */
const SEA: Record<string, readonly [number, number]> = { MDG: [1, 0], LKA: [0.7, 0.7], JPN: [1, 0], TWN: [1, 0], PHL: [1, 0] };

/** `id` is the country it stands for. A place too small to see has a dot without one. */
export type Dot = { id?: string; x: number; y: number; r: number; fill: Color | "cotton"; edge: "ink" | "cotton" | "seam" | "none" };
/** `under` means that one end is behind the globe, so nothing of the arrow may show outside the globe's edge. */
export type Arrow = Drawn & { id: string; from: string; to: string; color: Color; faded: boolean; dashed: boolean; under: boolean };
/** `radius` is the globe's edge. `ball` is how large all of it would be: the same, or more if it comes nearer. */
export type Picture = { turn: Turn; radius: number; ball: number; arrows: Arrow[]; dots: Dot[]; names: Placed[] };

/** Everything that does not change while the globe turns, worked out once. */
export type Ready = {
  arcs: { id: string; to: string; from: string; points: Float64Array; width: number; color: Color; dashed: boolean }[];
  /** Places too small to see, which get a dot. */
  specks: Vec[];
  labels: (Label & { at: Vec })[];
  focus?: { id: string; at: Vec; /** Too small for its own shape to show. */ dot: boolean };
};

export type View = { middle: Middle & Partial<Look>; width: number; height: number; part: number; marked?: string };

/** Leaves room beside, above and below the globe for the names of places behind it. */
export const radiusOf = (width: number, height: number): number => Math.max(0, Math.min(width * 0.39, height / 2 - 28));
/** How heavy arrows and dots are: 1 on a laptop, half on a phone, and more on a globe that is larger than usual. */
export const boldOf = (width: number, height: number): number => (width < 480 ? 0.5 : Math.max(1, radiusOf(width, height) / 270));
/** The size of the letters, in px. A line of them is 4 px higher. */
export const lettersOf = (bold: number): number => (bold > 1.2 ? 17 : 14);

/** How far inside the globe's edge the head of an arrow to the far side ends, in px. */
const EDGE = 3;

/** For a globe that has no scale of its own: its largest route is 5.6 px wide. */
export const scaleBy = (routes: Route[]): Scale => ({ amount: Math.max(0, ...routes.map((r) => r.amount)), width: 5.6 });
export const widthsOf = (routes: Route[], scale: Scale, bold: number): Widths => Object.fromEntries(routes.map((r) => [r.id, widthOf(r.amount, scale, bold)]));

/**
 * Two round amounts and how wide their arrows are, because a square root makes small routes look bigger than they are.
 * The second is about an eighth of the first, or more if an eighth is so thin that smaller amounts look the same.
 */
export function samplesOf(scale: Scale, bold: number): { amount: number; width: number }[] {
  if (scale.amount < 2) return [];
  const sample = (x: number) => {
    const ten = 10 ** Math.floor(Math.log10(x));
    const amount = [5, 2, 1].map((k) => k * ten).find((k) => k <= x)!;
    return { amount, width: widthOf(amount, scale, bold) };
  };
  // Few arrows are wider than 8.5 px, and a sample should look like the arrows.
  const first = sample(scale.amount * Math.min(1, (8.5 / scale.width) ** 2));
  const second = [8, 4, 2].map((n) => sample(first.amount / n)).find((s) => s.width > LEAST);
  return second ? [first, second] : [first];
}

type Things = {
  countries: Map<string, Country>;
  routes: Route[];
  widths: Widths;
  focus?: string;
  labels: Label[];
  shapes?: Shape[];
  /** How large the whole globe is, in px. */
  ball: number;
};

export function makeReady({ countries, routes, widths, focus, labels, shapes, ball }: Things): Ready {
  const at = (id: string) => {
    const c = countries.get(id);
    return c && onBall(c);
  };
  const sizes = new Map(shapes?.map((s) => [s.id, s.size * ball]));
  const sizeOf = (c: Country) => (!shapes ? 99 : c.shape ? (sizes.get(c.shape) ?? 0) : 0);
  const arcs = routes.flatMap((r) => {
    const [a, b, width] = [at(r.from), at(r.to), widths[r.id] ?? 0];
    if (!a || !b || r.amount <= 0 || width < 0.1) return [];
    return [{ id: r.id, from: r.from, to: r.to, points: arc(a, b), width, color: r.color, dashed: r.dashed ?? false }];
  });
  // Wide ones first, so the narrow ones are drawn on top of them.
  arcs.sort((a, b) => b.width - a.width);
  const here = focus ? countries.get(focus) : undefined;
  return {
    arcs,
    specks: [...countries.values()].filter((c) => sizeOf(c) < 1.6).map(onBall),
    labels: labels.flatMap((l) => (at(l.id) ? [{ ...l, at: at(l.id)! }] : [])),
    focus: here && { id: here.id, at: onBall(here), dot: sizeOf(here) < 6 },
  };
}

/** The direction a line sets off in. */
function wayFrom(line: Line): [number, number] {
  const n = Math.min(line.length - 2, 6);
  const [dx, dy] = [(line[n] ?? 0) - (line[0] ?? 0), (line[n + 1] ?? 0) - (line[1] ?? 0)];
  const far = Math.hypot(dx, dy) || 1;
  return [dx / far, dy / far];
}

export function draw(ready: Ready, view: View, keep: Map<string, number>): Picture {
  const { width, height, part, marked } = view;
  const bold = boldOf(width, height);
  const turn = turnTo(view.middle);
  const radius = radiusOf(width, height);
  const ball = radius * (view.middle.near ?? 1);
  const see = (v: Vec): [x: number, y: number] | undefined => {
    const [x, y, z] = apply(turn, v);
    return z > 0.02 && Math.hypot(x, y) * ball < radius ? [x * ball, -y * ball] : undefined;
  };

  const short = 3 + 12 * bold;
  const paths = ready.arcs.map((a) => ({ ...a, ...seen(a.points, turn, radius, ball) })).filter((p) => p.line.length > 2);
  for (const [, group] of groupBy(paths.filter((p) => p.leaves), (p) => p.from)) {
    const lines = spread(group.map((p) => ({ line: back(p.line), width: p.width })), 20 * bold - 5, false);
    group.forEach((p, n) => (p.line = back(lines[n]!)));
  }
  for (const [, group] of groupBy(paths.filter((p) => p.arrives), (p) => p.to)) {
    const lines = spread(group.map((p) => ({ line: p.line, width: p.width })), short);
    group.forEach((p, n) => (p.line = lines[n]!));
  }
  const arrows = paths.map((p): Arrow => {
    // One that comes from behind the globe starts a little outside it. Cut off at the edge, it seems to slide out.
    const [ux, uy] = wayFrom(p.line);
    const line = p.leaves ? p.line : [p.line[0]! - ux * (p.width + 2), p.line[1]! - uy * (p.width + 2), ...p.line];
    return {
      ...finish(line, { width: p.width, short: p.arrives ? short : EDGE, dashed: p.dashed, part }),
      id: p.id,
      from: p.from,
      to: p.to,
      color: p.color,
      // A region's fold in the world's bale has its color for a name, and stands for all of its arrows.
      faded: marked !== undefined && ![p.id, p.from, p.to, p.color].includes(marked),
      dashed: p.dashed,
      under: !p.leaves || !p.arrives,
    };
  });
  arrows.sort((a, b) => Number(b.faded) - Number(a.faded)); // the ones being pointed at end up on top

  const dots: Dot[] = ready.specks.flatMap((v) => {
    const p = see(v);
    return p ? [{ x: p[0], y: p[1], r: 1.2 + 0.8 * bold, fill: "cotton", edge: "seam" }] : [];
  });
  const middle = ready.focus && see(ready.focus.at);
  if (middle) dots.push({ id: ready.focus!.id, x: middle[0], y: middle[1], r: 3 + 2 * bold, fill: "ink", edge: ready.focus!.dot ? "cotton" : "none" }); // on a larger country, it covers the tangle where its arrows start
  // Arrows stop short of a place, so a dot shows where it is. The world has too many places for that.
  const partners = new Map(paths.flatMap(({ from, to, line, leaves, arrives }) => [
    ...(leaves ? [[from, line.slice(0, 2)] as const] : []),
    ...(arrives ? [[to, line.slice(-2)] as const] : []),
  ]));
  const dotted = [...partners].flatMap(([id, [x, y]]): Spot[] =>
    id !== ready.focus?.id && (ready.focus || ready.labels.some((l) => l.id === id)) ? [{ id, x: x!, y: y! }] : [],
  );
  const wide = 4 + 3 * bold;
  const rings = dotted.filter((d) => ready.labels.some((l) => l.ring && l.id === d.id));
  for (const { id, x, y } of dotted) {
    if (rings.some((r) => Math.hypot(r.x - x, r.y - y) < wide + 3)) continue; // half a dot under a ring looks like a mistake
    dots.push({ id, x, y, r: 1 + 2 * bold, fill: "ink", edge: "cotton" });
  }
  for (const { id, x, y } of rings.toReversed()) dots.push({ id, x, y, r: wide, fill: "cotton", edge: "ink" }); // the largest on top

  const high = lettersOf(bold) + 4;
  const near = ready.labels.flatMap((l): Name[] => {
    const at = see(l.at);
    if (at && l.small) return [];
    if (at) {
      const line = paths.find((p) => p.from === l.id)?.line ?? back(paths.find((p) => p.to === l.id)?.line ?? []);
      return [{ id: l.id, x: at[0], y: at[1], width: l.width, height: high, arrow: wayFrom(line), sea: SEA[l.id], ring: l.ring, most: l.most }];
    }
    // It is behind the globe, so its name goes outside, where its widest arrow passes the edge.
    const mine = paths.find((p) => p.from === l.id || p.to === l.id);
    if (!mine) return [];
    const [x, y] = (mine.from === l.id ? mine.line.slice(0, 2) : mine.line.slice(-2)) as [number, number];
    return [{ id: l.id, x, y, width: l.width, height: high, arrow: [-x / radius, -y / radius], hidden: true, most: l.most }];
  });
  const around = (id: string, x: number, y: number, r: number) => ({ id, x: x - r, y: y - r, width: 2 * r, height: 2 * r });
  const blocked = rings.map((r) => around(r.id, r.x, r.y, wide));
  if (middle) blocked.push(around(ready.focus!.id, ...middle, 14));
  // An arrow from behind the globe starts at the globe's edge, and one that goes there ends at it.
  const ends = paths.flatMap(({ from, to, line }) => [
    { id: from, x: line[0]!, y: line[1]! },
    { id: to, x: line.at(-2)!, y: line.at(-1)! },
  ]);
  const nameless = dotted.filter((d) => near.every((n) => n.id !== d.id));
  const world = !ready.focus;
  const most = world ? MISTAKEN : 5;
  const names = placeNames(near, { arrows, world, ends, nameless, blocked, frame: { x: -width / 2, y: -height / 2, width, height }, radius, most }, keep);
  return { turn, radius, ball, arrows, dots, names };
}
