// Works out everything the globe shows from one angle, in pixels from its middle. The flat globe and the live one
// both draw exactly this, so nothing jumps when one takes over from the other.
import type { Country } from "../../data/format.ts";
import type { Color } from "../places.ts";
import type { Shape } from "./land.ts";
import { placeNames, type Name, type Placed } from "./names.ts";
import { arc, back, finish, seen, spread, widthInWorld, widthOfShare, type Drawn, type Line } from "./routes.ts";
import { apply, onBall, turnTo, type Middle, type Turn, type Vec } from "./sphere.ts";

/** One arrow, as plain data. `amount` is in tonnes or dollars. */
export type Route = { id: string; from: string; to: string; amount: number; color: Color; dashed?: boolean };
export type Widths = Record<string, number>;
/** A name to write beside a place. `ring` marks a place that also resells. `bare` is its width without the note. */
export type Label = { id: string; text: string; note?: string; width: number; bare: number; ring?: boolean };

export type Dot = { x: number; y: number; r: number; fill: Color | "cotton"; edge: "ink" | "cotton" | "seam" | "none" };
export type Arrow = Drawn & { id: string; from: string; to: string; color: Color; faded: boolean };
export type Picture = { turn: Turn; radius: number; arrows: Arrow[]; dots: Dot[]; names: Placed[] };

/** Everything that does not change while the globe turns, worked out once. */
export type Ready = {
  arcs: { id: string; to: string; from: string; points: Float64Array; width: number; color: Color; dashed: boolean }[];
  /** Places too small to see, which get a dot. */
  specks: Vec[];
  labels: (Label & { at: Vec })[];
  focus?: { at: Vec; /** Too small for its own shape to show. */ dot: boolean };
};

export type View = { middle: Middle; width: number; height: number; phone: boolean; part: number; marked?: string };

/** At most 0.39 of the box, or 0.34 on a phone, so that the highest arcs stay inside. */
export const radiusOf = (width: number, height: number, phone: boolean): number => Math.min(width * (phone ? 0.34 : 0.39), height * 0.385);

const NAME_HEIGHT = 22;
const NOTE_HEIGHT = 18;

/** How wide each route is. Without `total`, which is all of one country's trade, the largest route sets the scale. */
export function widthsOf(routes: Route[], total: number | undefined, phone: boolean): Widths {
  const largest = Math.max(...routes.map((r) => r.amount));
  return Object.fromEntries(routes.map((r) => [r.id, total ? widthOfShare(r.amount / total, phone) : widthInWorld(r.amount, largest, phone)]));
}

type Things = {
  countries: Map<string, Country>;
  routes: Route[];
  widths: Widths;
  focus?: string;
  labels: Label[];
  shapes?: Shape[];
  radius: number;
};

export function makeReady({ countries, routes, widths, focus, labels, shapes, radius }: Things): Ready {
  const at = (id: string) => {
    const c = countries.get(id);
    return c && onBall(c);
  };
  const sizes = new Map(shapes?.map((s) => [s.id, s.size * radius]));
  const sizeOf = (c: Country) => (shapes ? (sizes.get(c.shape ?? "") ?? 0) : 99);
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
    focus: here && { at: onBall(here), dot: sizeOf(here) < 6 },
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
  const { width, height, phone, part, marked } = view;
  const turn = turnTo(view.middle);
  const radius = radiusOf(width, height, phone);
  const see = (v: Vec): [x: number, y: number] | undefined => {
    const [x, y, z] = apply(turn, v);
    return z > 0.02 ? [x * radius, -y * radius] : undefined;
  };

  const short = phone ? 9 : 15;
  const paths = ready.arcs.map((a) => ({ ...a, ...seen(a.points, turn, radius) }));
  for (const [, group] of Map.groupBy(paths.filter((p) => p.leaves), (p) => p.from)) {
    const lines = spread(group.map((p) => ({ line: back(p.runs[0]!), width: p.width })), phone ? 5 : 15, false);
    group.forEach((p, n) => (p.runs = [back(lines[n]!), ...p.runs.slice(1)]));
  }
  for (const [, group] of Map.groupBy(paths.filter((p) => p.arrives), (p) => p.to)) {
    const lines = spread(group.map((p) => ({ line: p.runs.at(-1)!, width: p.width })), short);
    group.forEach((p, n) => (p.runs = [...p.runs.slice(0, -1), lines[n]!]));
  }
  const arrows = paths.map(
    (p): Arrow => ({
      ...finish(p, { width: p.width, short, dashed: p.dashed, part }),
      id: p.id,
      from: p.from,
      to: p.to,
      color: p.color,
      faded: marked !== undefined && marked !== p.id && marked !== p.from && marked !== p.to,
    }),
  );
  arrows.sort((a, b) => Number(b.faded) - Number(a.faded)); // the ones being pointed at end up on top

  const dots: Dot[] = ready.specks.flatMap((v) => {
    const p = see(v);
    return p ? [{ x: p[0], y: p[1], r: phone ? 1.6 : 2, fill: "cotton", edge: "seam" }] : [];
  });
  const middle = ready.focus && see(ready.focus.at);
  if (middle && ready.focus!.dot) dots.push({ x: middle[0], y: middle[1], r: phone ? 4 : 5, fill: "ink", edge: "cotton" });

  const near = ready.labels.flatMap((l): Name[] => {
    const at = see(l.at);
    if (at) {
      if (l.ring) dots.push({ x: at[0], y: at[1], r: phone ? 5.5 : 7, fill: "cotton", edge: "ink" });
      const out = paths.find((p) => p.from === l.id)?.runs[0];
      const line = out ?? back(paths.find((p) => p.to === l.id)?.runs.at(-1) ?? []);
      return [{ id: l.id, x: at[0], y: at[1], width: l.width, height: NAME_HEIGHT + (l.note ? NOTE_HEIGHT : 0), arrow: wayFrom(line), ring: l.ring }];
    }
    // It is behind the globe, so its name goes at the top of its highest arc.
    const mine = paths.flatMap((p) => (p.from === l.id ? p.runs.slice(0, 1) : p.to === l.id ? p.runs.slice(-1) : [])).flat();
    let [x, y, far] = [0, 0, 1];
    for (let n = 0; n < mine.length; n += 2) {
      const here = Math.hypot(mine[n]!, mine[n + 1]!);
      if (here > far) [x, y, far] = [mine[n]!, mine[n + 1]!, here];
    }
    // No note either: it would explain a ring that can't be seen.
    return far > 1 ? [{ id: l.id, x, y, width: l.bare, height: NAME_HEIGHT, arrow: [-x / far, -y / far], hidden: true }] : [];
  });
  const around = (id: string, x: number, y: number, r: number) => ({ id, x: x - r, y: y - r, width: 2 * r, height: 2 * r });
  const blocked = near.flatMap((n) => (n.ring ? [around(n.id, n.x, n.y, phone ? 5.5 : 7)] : []));
  if (middle) blocked.push(around("", ...middle, 14));
  // An arrow from behind the globe starts at the globe's edge, and one that goes there ends at it.
  const ends = paths.flatMap(({ from, to, runs }) =>
    runs.length ? [[from, runs[0]!.slice(0, 2)] as const, [to, runs.at(-1)!.slice(-2)] as const].map(([id, [x, y]]) => ({ id, x: x!, y: y! })) : [],
  );
  // The whole world has so many arrows that every name covers some.
  const most = ready.focus ? 5 : Infinity;
  const names = placeNames(near, { arrows, ends, blocked, frame: { x: -width / 2, y: -height / 2, width, height }, radius, most }, keep);
  return { turn, radius, arrows, dots, names };
}
