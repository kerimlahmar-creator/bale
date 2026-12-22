// How a route is drawn: docs/research/design-references.md, part 1.7. Everything here is in pixels from the middle
// of the globe, x to the right and y down. The flat globe and the live one both draw exactly these shapes.
import { angle, type Turn, type Vec } from "./sphere.ts";

/** Longer routes rise higher, up to 0.30 of the globe's radius. */
export const lift = (radians: number): number => Math.min(0.3, 0.22 * radians);

/** One country's route: 12 px at 60% of its trade. The square root keeps small routes visible. */
export function widthOfShare(share: number, phone: boolean): number {
  const wide = Math.min(14, Math.max(1.5, 12 * Math.sqrt(share / 0.6)));
  return phone ? Math.max(1.5, wide / 2) : wide;
}
/** A route in the world view, next to the largest one. */
export const widthInWorld = (amount: number, largest: number, phone: boolean): number =>
  Math.max(1, (phone ? 3 : 5.6) * Math.sqrt(amount / largest));

const STEPS = 48;
/** Points along the great circle from a to b, lifted in the middle. Worked out once, however the globe turns. */
export function arc(a: Vec, b: Vec): Float64Array {
  const theta = angle(a, b);
  const points = new Float64Array((STEPS + 1) * 3);
  if (theta < 1e-4) return points.subarray(0, 0);
  const rise = lift(theta);
  for (let n = 0; n <= STEPS; n++) {
    const t = n / STEPS;
    const up = (1 + rise * Math.sin(Math.PI * t)) / Math.sin(theta);
    const p = Math.sin((1 - t) * theta) * up;
    const q = Math.sin(t * theta) * up;
    for (let k = 0; k < 3; k++) points[n * 3 + k] = p * a[k]! + q * b[k]!;
  }
  return points;
}

/** Corners of a line, x and y in turn. */
export type Line = number[];
/** The parts of a route that can be seen, from the seller to the buyer. */
export type Path = { runs: Line[]; /** Its start is on this side of the globe. */ leaves: boolean; /** So is its end. */ arrives: boolean };
export type Drawn = { lines: Line[]; width: number; head?: Line };

export type How = {
  width: number;
  /** How far short of the buyer the arrow stops, in px. */
  short: number;
  dashed?: boolean;
  /** 0 to 1: how much of the route is drawn so far. */
  part?: number;
};

/** How long an arrowhead is, in px, and how wide next to that. */
const headOf = (width: number) => 5 + 1.5 * width;
const HEAD = 1.04;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Cuts off everything after `length` px. */
function upTo(line: Line, length: number): Line {
  const out = line.slice(0, 2);
  let gone = 0;
  for (let n = 2; n < line.length; n += 2) {
    const [ax, ay, bx, by] = [line[n - 2]!, line[n - 1]!, line[n]!, line[n + 1]!];
    const step = Math.hypot(bx - ax, by - ay);
    if (gone + step >= length) {
      const t = step ? (length - gone) / step : 0;
      return [...out, mix(ax, bx, t), mix(ay, by, t)];
    }
    gone += step;
    out.push(bx, by);
  }
  return out;
}
const lengthOf = (line: Line) => {
  let sum = 0;
  for (let n = 2; n < line.length; n += 2) sum += Math.hypot(line[n]! - line[n - 2]!, line[n + 1]! - line[n - 1]!);
  return sum;
};

/** Cuts a line into dashes. */
export function dashes(line: Line, on: number, off: number): Line[] {
  const out: Line[] = [];
  const all = lengthOf(line);
  for (let from = 0; from < all; from += on + off) {
    const upToEnd = upTo(line, Math.min(all, from + on));
    out.push(upTo(back(upToEnd), Math.min(on, all - from))); // backwards, to drop everything before `from`
  }
  return out;
}

/** What can be seen of a route from here. `points` comes from `arc`, and `radius` is the globe's, in px. */
export function seen(points: Float64Array, m: Turn, radius: number): Path {
  const runs: Line[] = [];
  let run: Line = [];
  let was: { x: number; y: number; r: number; front: boolean } | undefined;
  let leaves = false;
  for (let n = 0; n < points.length; n += 3) {
    const [px, py, pz] = [points[n]!, points[n + 1]!, points[n + 2]!];
    const x = m[0]! * px + m[1]! * py + m[2]! * pz;
    const y = m[3]! * px + m[4]! * py + m[5]! * pz;
    const z = m[6]! * px + m[7]! * py + m[8]! * pz;
    const r = Math.hypot(x, y);
    const now = { x: x * radius, y: -y * radius, r, front: z >= 0 || r >= 1 };
    if (was && was.front !== now.front) {
      // It passes the edge of the globe between these two points.
      const t = Math.max(0, Math.min(1, (1 - was.r) / (now.r - was.r || 1)));
      run.push(mix(was.x, now.x, t), mix(was.y, now.y, t));
      if (was.front) {
        runs.push(run);
        run = [];
      }
    }
    if (now.front) run.push(now.x, now.y);
    if (!n) leaves = now.front;
    was = now;
  }
  if (run.length > 2) runs.push(run);
  return { runs, leaves, arrives: was?.front === true && run.length > 2 };
}

/**
 * Arrows that reach a buyer side by side would hide each other's heads. This moves them apart around the buyer, each
 * as little as possible, and wide ones less than narrow ones. All the lines have to end at the same point. Without
 * `headed`, the same is done for the plain ends of routes that leave one seller.
 */
export function spread(ends: { line: Line; width: number }[], short: number, headed = true): Line[] {
  const [cx, cy] = ends[0]!.line.slice(-2) as [number, number];
  const near = short + 15;
  const all = ends.map(({ line, width }) => {
    let n = line.length - 4;
    while (n > 0 && Math.hypot(line[n]! - cx, line[n + 1]! - cy) < near) n -= 2;
    return { line, width, angle: Math.atan2(line[n + 1]! - cy, line[n]! - cx) };
  });
  // In order around the buyer, starting after the widest gap.
  const round = [...all].sort((a, b) => a.angle - b.angle);
  const gap = (n: number) => (n ? round[n]!.angle - round[n - 1]!.angle : round[0]!.angle + 2 * Math.PI - round.at(-1)!.angle);
  const first = round.reduce((best, _, n) => (gap(n) > gap(best) ? n : best), 0);
  for (const a of round.splice(0, first)) round.push({ ...a, angle: a.angle + 2 * Math.PI });

  /** Half the width of an arrow at some distance from the buyer, with its white edge. */
  const half = (width: number, far: number) => {
    const size = headOf(width);
    return far > short + size + 0.01 ? width / 2 + 1 : ((far - short) / size) * ((size * HEAD) / 2 + 1);
  };
  const room = (a: number, b: number) =>
    headed
      ? Math.max(...[a, b].map((w) => short + headOf(w)).map((far) => Math.asin(Math.min(1, (half(a, far) + half(b, far)) / far))))
      : Math.asin(Math.min(1, ((a + b) / 2 + 2) / near));

  // The least movement that gives each its room: average those that would overlap, and lay them out around that.
  let taken = 0;
  const groups: { sum: number; weight: number; from: number }[] = [];
  const offsets = round.map((a, n) => (taken += n ? room(round[n - 1]!.width, a.width) : 0));
  round.forEach((a, n) => {
    let group = { sum: (a.angle - offsets[n]!) * a.width, weight: a.width, from: n };
    for (let last = groups.at(-1); last && last.sum / last.weight > group.sum / group.weight; last = groups.at(-1)) {
      groups.pop();
      group = { sum: last.sum + group.sum, weight: last.weight + group.weight, from: last.from };
    }
    groups.push(group);
  });
  const turns = new Map(
    round.map((a, n) => {
      const group = groups.findLast((g) => g.from <= n)!;
      return [a.line, group.sum / group.weight + offsets[n]! - a.angle] as const;
    }),
  );
  return ends.map(({ line }) => bend(line, turns.get(line)!, near));
}

/** Bows a line so that it reaches its last point from another side, `turn` radians round. Its start stays put. */
function bend(line: Line, turn: number, near: number): Line {
  if (Math.abs(turn) < 1e-3) return line;
  const [cx, cy] = line.slice(-2) as [number, number];
  const all = Math.hypot(line[0]! - cx, line[1]! - cy);
  const out: Line = [];
  for (let n = 0; n < line.length; n += 2) {
    const [x, y] = [line[n]! - cx, line[n + 1]! - cy];
    // All of the turn at `near` px from the end, and less and less of it toward the start.
    const by = turn * (Math.max(0, all - Math.hypot(x, y)) / Math.max(near, all - near)) ** 2;
    const [c, s] = [Math.cos(by), Math.sin(by)];
    out.push(cx + x * c - y * s, cy + x * s + y * c);
  }
  return out;
}
/** The same line from its other end. */
export const back = (line: Line): Line => line.map((_, n) => line[line.length - 2 - n + 2 * (n % 2)]!);

/** Turns a path into an arrow: cut short of the buyer, with a head. */
export function finish({ runs, arrives }: Omit<Path, "leaves">, { width, short, dashed, part = 1 }: How): Drawn {
  const lines = [...runs];
  let head: Line | undefined;
  let last = lines.at(-1);
  if (last && arrives) {
    // Neighbors are close together, so a short route gives up some of its gap and some of its arrowhead.
    const all = lengthOf(last);
    const tip = (all - Math.min(short, all * 0.3)) * part;
    const size = Math.min(headOf(width), tip * 0.6);
    const base = upTo(last, tip - size);
    const [ex, ey] = upTo(last, tip).slice(-2) as [number, number];
    const [bx, by] = base.slice(-2) as [number, number];
    const far = Math.hypot(ex - bx, ey - by) || 1;
    const [ux, uy] = [(ex - bx) / far, (ey - by) / far];
    const half = (size * HEAD) / 2;
    head = [ex, ey, bx - uy * half, by + ux * half, bx + uy * half, by - ux * half];
    width = Math.min(width, half * 1.6);
    // The line runs a little way into the arrowhead, so no gap shows between them.
    last = [...base, bx + ux * size * 0.3, by + uy * size * 0.3];
    lines[lines.length - 1] = last;
  } else if (last && part < 1) {
    lines[lines.length - 1] = upTo(last, lengthOf(last) * part);
  }
  return { lines: dashed ? lines.flatMap((l) => dashes(l, Math.max(6, 1.5 * width), Math.max(3.5, 0.7 * width))) : lines, width, head };
}

/** The same arrowhead, 1 px bigger on every side: a triangle grows evenly from the middle of its inner circle. */
export function grow(head: Line, by = 1): Line {
  const [ax, ay, bx, by_, cx, cy] = head as [number, number, number, number, number, number];
  const a = Math.hypot(bx - cx, by_ - cy);
  const b = Math.hypot(ax - cx, ay - cy);
  const c = Math.hypot(ax - bx, ay - by_);
  const around = a + b + c;
  const area = Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by_ - ay)) / 2;
  if (area < 0.01) return head;
  const mx = (a * ax + b * bx + c * cx) / around;
  const my = (a * ay + b * by_ + c * cy) / around;
  const k = 1 + by / ((2 * area) / around);
  return [ax, ay, bx, by_, cx, cy].map((v, n) => (n % 2 ? my + (v - my) * k : mx + (v - mx) * k));
}
