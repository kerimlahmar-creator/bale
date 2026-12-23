// The globe as a flat drawing: for the first moment, and for browsers without WebGL. Same picture as live.ts.
import { useId, useMemo } from "react";
import { paint } from "../places.ts";
import type { Land } from "./land.ts";
import type { Dot, Picture } from "./picture.ts";
import { grow, type Line } from "./routes.ts";
import { onBall, type Turn } from "./sphere.ts";

const px = (n: number) => n.toFixed(1);
const path = (line: Line) => line.reduce((d, n, k) => d + (k === 0 ? "M" : k % 2 ? "," : "L") + px(n), "");

/** Outlines that are partly behind the globe follow its edge there, so what is left still closes. */
function outline(ring: Float32Array, m: Turn, radius: number): string {
  let d = "";
  let seen = false;
  for (let n = 0; n < ring.length; n += 3) {
    const [a, b, c] = [ring[n]!, ring[n + 1]!, ring[n + 2]!];
    const x = m[0]! * a + m[1]! * b + m[2]! * c;
    const y = m[3]! * a + m[4]! * b + m[5]! * c;
    const front = m[6]! * a + m[7]! * b + m[8]! * c >= 0;
    if (front) seen = true;
    const k = radius / (front ? 1 : Math.hypot(x, y) || 1);
    d += `${n ? "L" : "M"}${px(x * k)},${px(-y * k)}`;
  }
  return seen ? `${d}Z` : "";
}
/** Coasts and borders just stop at the edge. */
function strokes(line: Float32Array, m: Turn, radius: number): string {
  let d = "";
  let pen = "M";
  for (let n = 0; n < line.length; n += 3) {
    const [a, b, c] = [line[n]!, line[n + 1]!, line[n + 2]!];
    if (m[6]! * a + m[7]! * b + m[8]! * c < 0) pen = "M";
    else {
      d += `${pen}${px((m[0]! * a + m[1]! * b + m[2]! * c) * radius)},${px(-(m[3]! * a + m[4]! * b + m[5]! * c) * radius)}`;
      pen = "L";
    }
  }
  return d;
}

const dot = (d: Dot, n: number) => (
  <circle
    key={n}
    cx={px(d.x)}
    cy={px(d.y)}
    r={d.edge === "cotton" ? d.r + 0.75 : d.r}
    fill={`var(--${d.fill})`}
    stroke={d.edge === "none" ? undefined : `var(--${d.edge})`}
    strokeWidth={d.edge === "seam" ? 1 : 1.5}
  />
);

/** `inked`: the outlines to fill with ink. */
type Props = { picture: Picture; land?: Land; inked: string[]; width: number; height: number };

export function Flat({ picture, land, inked, width, height }: Props) {
  const { turn, radius, ball, arrows, dots } = picture;
  const id = useId();
  const shapes = useMemo(() => land?.shapes.map((s) => ({ id: s.id, rings: s.rings.map(toBall) })), [land]);
  const inside = `url(#${id})`;
  const ground = (of: typeof shapes) => of?.map((s) => s.rings.map((r) => outline(r, turn, ball)).join("")).join("");
  return (
    <svg width={width} height={height} viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`} aria-hidden="true">
      <clipPath id={id}>
        <circle r={radius - 1} />
      </clipPath>
      <circle r={radius} fill="var(--sacking)" />
      <g clipPath={ball > radius ? inside : undefined}>
        <path d={ground(shapes)} fill="var(--cotton)" fillRule="evenodd" />
        {inked.length > 0 && <path d={ground(shapes?.filter((s) => inked.includes(s.id)))} fill="var(--ink)" fillRule="evenodd" />}
        <path d={land?.lines.map((l) => strokes(l, turn, ball)).join("")} fill="none" stroke="var(--seam)" />
      </g>
      <circle r={radius} fill="none" stroke="var(--ink)" strokeWidth="2" />
      {dots.filter((d) => d.edge === "seam").map(dot)}
      {arrows.map((a) => {
        const d = a.lines.map(path).join("");
        return (
          <g key={a.id} opacity={a.faded ? 0.25 : 1} fill="none" strokeLinejoin="round" strokeLinecap={a.dashed ? "butt" : "round"} clipPath={a.under ? inside : undefined}>
            <path d={d} stroke="var(--cotton)" strokeWidth={a.width + 2} />
            {a.head && <path d={`${path(grow(a.head))}Z`} fill="var(--cotton)" />}
            <path d={d} stroke={paint(a.color)} strokeWidth={a.width} />
            {a.head && <path d={`${path(a.head)}Z`} fill={paint(a.color)} />}
          </g>
        );
      })}
      {dots.filter((d) => d.edge !== "seam").map(dot)}
    </svg>
  );
}

function toBall(degrees: Float32Array): Float32Array {
  const out = new Float32Array((degrees.length / 2) * 3);
  for (let n = 0; n < degrees.length; n += 2) out.set(onBall({ lon: degrees[n]!, lat: degrees[n + 1]! }), (n / 2) * 3);
  return out;
}
