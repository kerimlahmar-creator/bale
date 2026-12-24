// What is under a finger or a mouse: an arrow, or else a country.
import { shapeAt, type Shape } from "./land.ts";
import type { Arrow, Picture } from "./picture.ts";
import { apply, undo, whereIs, type Vec } from "./sphere.ts";

/** A finger is about this wide, in pixels, and Rwanda is not. */
export const REACH = 24;
/** Around a dot, its country is meant this far out. A thin arrow is as wide as this to each side of its middle. */
const AROUND = { mouse: { dot: 4, arrow: 5 }, touch: { dot: 10, arrow: REACH / 2 } };

export type Place = { id: string; shape: string | null; at: Vec };
/** For an arrow, `id` is its route's. */
export type Found = { kind: "arrow" | "place"; id: string };

/** The nearest of a list, if it is near enough. Of two that are as near, the later one is drawn on top. */
function nearest<T>(list: T[], far: (one: T) => number, most: (one: T) => number): T | undefined {
  let best: T | undefined;
  let least = Infinity;
  for (const one of list) {
    const now = far(one);
    if (now <= most(one) && now <= least) [best, least] = [one, now];
  }
  return best;
}

/** How far a point is from an arrow, in px. 0 if it is on it. */
export function fromArrow(x: number, y: number, { lines, width, head }: Pick<Arrow, "lines" | "width" | "head">): number {
  const fromPiece = (ax: number, ay: number, bx: number, by: number) => {
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  };
  let least = Infinity;
  for (const line of lines) {
    for (let n = 2; n < line.length; n += 2) least = Math.min(least, fromPiece(line[n - 2]!, line[n - 1]!, line[n]!, line[n + 1]!) - width / 2);
  }
  if (head) {
    const sides = [0, 2, 4].map((n) => {
      const [ax, ay, bx, by] = [head[n]!, head[n + 1]!, head[(n + 2) % 6]!, head[(n + 3) % 6]!];
      least = Math.min(least, fromPiece(ax, ay, bx, by));
      return (bx - ax) * (y - ay) > (by - ay) * (x - ax);
    });
    if (sides[0] === sides[1] && sides[1] === sides[2]) return 0; // on the same side of all three, so inside
  }
  return Math.max(0, least);
}

/**
 * `x` and `y` are pixels from the middle of the globe, y down. `places` are the ones that can be picked.
 * What is drawn on the map comes before the map: a name or a dot stands for its country, and then come the arrows.
 * On the land a mouse is exact, so the country under it is meant. A finger is not, so the nearest one is.
 */
export function pick(x: number, y: number, by: "mouse" | "touch", { turn, radius, ball, names, dots, arrows }: Picture, places: Place[], shapes: Shape[] = []): Found | undefined {
  const place = (id: string | undefined): Found | undefined => (places.some((p) => p.id === id) ? { kind: "place", id: id! } : undefined);
  const around = AROUND[by];

  const name = names.find((n) => x >= n.x - 3 && x <= n.x + n.width + 3 && y >= n.y - 3 && y <= n.y + n.height + 3); // 24 px high
  const dot = nearest(dots.filter((d) => d.id), (d) => Math.max(0, Math.hypot(d.x - x, d.y - y) - d.r), () => around.dot);
  const marked = place(name?.id) ?? place(dot?.id);
  if (marked) return marked;
  const arrow = nearest(arrows, (a) => fromArrow(x, y, a), (a) => Math.max(1, around.arrow - a.width / 2));
  if (arrow) return { kind: "arrow", id: arrow.id };

  const close = () =>
    nearest(places, ({ at }) => {
      const [px, py, pz] = apply(turn, at);
      return pz > 0 && Math.hypot(px, py) * ball <= radius ? Math.hypot(px * ball - x, -py * ball - y) : Infinity;
    }, () => REACH)?.id;
  const under = () => {
    if (Math.hypot(x, y) > radius) return undefined;
    const [bx, by] = [x / ball, -y / ball];
    const rest = Math.max(0, 1 - bx * bx - by * by);
    const shape = shapeAt(shapes, whereIs(undo(turn, [bx, by, Math.sqrt(rest)])));
    return places.find((p) => shape && p.shape === shape)?.id;
  };
  return place(by === "mouse" ? (under() ?? close()) : (close() ?? under()));
}
