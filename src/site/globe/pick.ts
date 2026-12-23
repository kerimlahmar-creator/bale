// Which country is under a finger or a mouse.
import { shapeAt, type Shape } from "./land.ts";
import type { Picture } from "./picture.ts";
import { apply, undo, whereIs, type Vec } from "./sphere.ts";

/** A finger is about this wide, in pixels, and Rwanda is not. */
export const REACH = 24;

export type Place = { id: string; shape: string | null; at: Vec };

/**
 * `x` and `y` are pixels from the middle of the globe, y down. `places` are the ones that can be picked.
 * A mouse is exact, so the country under it comes first. A finger is not, so the nearest one does.
 */
export function pick(x: number, y: number, by: "mouse" | "touch", { turn, radius, ball, names }: Picture, places: Place[], shapes: Shape[] = []): string | undefined {
  const name = names.find((n) => x >= n.x - 3 && x <= n.x + n.width + 3 && y >= n.y - 3 && y <= n.y + n.height + 3); // 24 px high
  if (name && places.some((p) => p.id === name.id)) return name.id;

  let near: string | undefined;
  let least = REACH;
  for (const { id, at } of places) {
    const [px, py, pz] = apply(turn, at);
    const far = Math.hypot(px * ball - x, -py * ball - y);
    if (pz > 0 && Math.hypot(px, py) * ball <= radius && far <= least) [near, least] = [id, far];
  }
  const under = () => {
    if (Math.hypot(x, y) > radius) return undefined;
    const [bx, by] = [x / ball, -y / ball];
    const rest = Math.max(0, 1 - bx * bx - by * by);
    const shape = shapeAt(shapes, whereIs(undo(turn, [bx, by, Math.sqrt(rest)])));
    return places.find((p) => shape && p.shape === shape)?.id;
  };
  return by === "mouse" ? (under() ?? near) : (near ?? under());
}
