// Both bales once more, small enough for the line that stays on top of a phone. They move while the slider does.
import { useId } from "react";
import { cloth, endToEnd, wireEvery } from "../../bale/cloth.ts";
import { useSize } from "../../parts/measure.ts";
import { paint } from "../../places.ts";
import { sumOf, type Row } from "../../rows.ts";
import { groupBy } from "../../../model/group.ts";

const HEIGHT = 16;
/** Room for the bulges of the cloth. */
const AIR = 1;

/** `rows` are the folds of the large ones, once there is an answer. With nothing to compare there is only the first. */
export function SmallBales({ rows = [], alone }: { rows?: Row[]; alone?: boolean }) {
  const id = useId();
  const [box, { width }] = useSize();
  const totals = [sumOf(rows, 0), sumOf(rows, 1)] as const;
  const longest = Math.max(...totals);
  const px = longest && width / longest;
  const colors = [...groupBy(rows, (r) => r.color)];
  return (
    <span ref={box} className="small-bales" aria-hidden="true">
      {px > 0 &&
        (alone ? [0] : [0, 1]).map((k) => {
          const long = totals[k]! * px;
          const { d, wires } = cloth(long, wireEvery(longest, true) * px, HEIGHT);
          const gone = totals[0] * px - long;
          return (
            <svg key={k} width={width} height={HEIGHT + 2 * AIR} viewBox={`0 ${-AIR} ${width} ${HEIGHT + 2 * AIR}`}>
              <clipPath id={`${id}${k}`}>
                <path d={d} />
              </clipPath>
              <pattern id={`${id}h`} width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="1.8" height="4.5" fill="var(--cotton)" />
              </pattern>
              {long > 0 && (
                <>
                  <g clipPath={`url(#${id}${k})`}>
                    {endToEnd(colors, ([, list]) => sumOf(list, k) * px).map(({ 0: color, x, width: wide }) => (
                      <rect key={color} x={x} y={-AIR} width={wide} height={HEIGHT + 2 * AIR} fill={paint(color)} />
                    ))}
                    {k > 0 && <rect y={-AIR} width={long} height={HEIGHT + 2 * AIR} fill={`url(#${id}h)`} />}
                  </g>
                  {k > 0 && <path d={d} fill="none" stroke="var(--ink)" strokeDasharray="3 2.5" />}
                  {wires.map((x) => (
                    <path key={x} d={`M${x},2V${HEIGHT - 2}`} stroke="var(--ink)" strokeWidth="2" />
                  ))}
                </>
              )}
              {gone > 6 && <rect x={long + 3} y="3" width={gone - 3.5} height={HEIGHT - 6} fill="none" stroke="var(--ink)" strokeDasharray="3 2.5" />}
            </svg>
          );
        })}
    </span>
  );
}
