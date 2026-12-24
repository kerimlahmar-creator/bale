// One country against similar ones over the same years, on the doubling axis. Each line is a country's imports against
// its own average before the change, the format economists know from Abadie, Diamond and Hainmueller's Figure 4.
import { useId } from "react";
import { change, spot, TICKS } from "../changes.ts";
import { textWidth, useFont, useSize } from "./measure.ts";
import { usePoint } from "./point.ts";
import "./similar.css";

export type Line = {
  id: string;
  name: string;
  /** ln(tonnes / the average before), one for each year. Undefined where there is no record. */
  changes: (number | undefined)[];
  /** Years in which more went out than came in. No percentage says that, and the axis has no place for it. */
  below?: number[];
};
export type Lines = {
  years: number[];
  me: Line;
  others: Line[];
  /** When the policy started. A year's point stands for its middle, so 2015.5 is January 1, 2016. */
  starts: number;
  /** The years compared, and how far this country's average moved between them. */
  before: number[];
  after: number[];
  averaged: number;
};

const inYear = ({ changes, below }: Line, year: number, n: number) => (below?.includes(year) ? "below zero" : change(changes[n]!));

const FONT = "400 14px Archivo";
const BOLD = "700 14px Archivo";
const LEFT = 58;
const TOP = 22;
/** Under the drawing: the years, and under those compared what they come to. */
const FOOT = 50;
/** A year's point is never cut in half at the edge. */
const SIDE = 16;
/** Between two years, so that both can be named. */
const NAMES = 36;

/** Arrows of years that follow each other, on the same side. */
function runs<T extends { n: number; side: number }>(list: T[]): T[][] {
  const all: T[][] = [];
  for (const g of list) {
    const last = all.at(-1)?.at(-1);
    if (last && last.n === g.n - 1 && last.side === g.side) all.at(-1)!.push(g);
    else all.push([g]);
  }
  return all;
}

type Props = Lines & {
  /** At the line where it starts, before the year: "New tariff". */
  policy: string;
  /** The gray lines: "29 similar countries". */
  who: string;
  /** Leave it out to fill the box it is in. */
  high?: number;
  label: string;
};

export function Similar({ years, me, others, starts, before, after, averaged, policy, who, high: asked, label }: Props) {
  const [box, { width, height }] = useSize();
  const fonts = useFont(FONT);
  const clip = useId();
  const [at, pointing] = usePoint();

  const high = asked ?? height;
  const room = width - LEFT;
  const tall = high - TOP - FOOT;
  const floor = TOP + tall;
  const step = (room - 2 * SIDE) / (years.length - 1);
  const across = (year: number) => LEFT + SIDE + (year - years[0]!) * step;
  const up = (x: number) => floor - spot(x, tall);
  /** Up or down to the edge that a point is past, or 0. */
  const past = (x: number) => (up(x) > floor ? 1 : up(x) < TOP ? -1 : 0);
  const path = ({ changes }: Line) =>
    changes.map((c, n) => (c === undefined ? "" : `${n && changes[n - 1] !== undefined ? "L" : "M"}${across(years[n]!).toFixed(1)},${up(c).toFixed(1)}`)).join("");

  /** The line nearest to the pointer in the nearest year. Where this country has left the drawing, that is its arrow. */
  const near = at && nearest(at);
  function nearest({ x, y }: { x: number; y: number }) {
    const n = Math.max(0, Math.min(years.length - 1, Math.round((x - LEFT - SIDE) / step)));
    let best: { line: Line; n: number; x: number; y: number } | undefined;
    let least = 24;
    for (const line of [me, ...others]) {
      const c = line.changes[n];
      if (c === undefined || (line !== me && past(c))) continue;
      const own = past(c) > 0 ? floor - 5 : past(c) < 0 ? TOP + 5 : up(c);
      if (Math.abs(own - y) < least) [best, least] = [{ line, n, x: across(years[n]!), y: own }, Math.abs(own - y)];
    }
    return best;
  }

  // Years in which this country is outside the drawing. Each gets an arrow at its edge, and its number if there is room.
  const gone = years.flatMap((year, n) => {
    const c = me.changes[n];
    const side = c === undefined ? 0 : past(c);
    if (c === undefined || !side) return [];
    /** Beside the arrow, how far there is room: to the edge, halfway to the next arrow, or to where the line passes. */
    const free = (by: 1 | -1) => {
      if (years[n + by] === undefined) return by > 0 ? width : LEFT;
      const next = me.changes[n + by];
      if (next === undefined || past(next)) return across(year + by / 2) - 2 * by;
      const level = side > 0 ? floor - 14 : TOP + 14;
      return across(year + by * Math.min(1, (level - up(c)) / (up(next) - up(c)))) - 5 * by;
    };
    const text = inYear(me, year, n);
    const [from, to, half] = [free(-1), free(1), fonts ? textWidth(text, BOLD) / 2 : Infinity];
    const words = to - from >= 2 * half && text;
    return [{ year, n, side, from, to, half, text, words, at: Math.max(from + half, Math.min(to - half, across(year))) }];
  });
  // Arrows too close together for a number each: of those side by side, the one farthest out gets one, over the others' room.
  const farOut = (g: (typeof gone)[number]) => (me.below?.includes(g.year) ? Infinity : Math.abs(me.changes[g.n]!));
  for (const run of runs(gone)) {
    if (run.some((g) => g.words)) continue;
    const [from, to] = [run[0]!.from, run.at(-1)!.to];
    const most = run.toSorted((a, b) => farOut(b) - farOut(a)).find((g) => to - from >= 2 * g.half);
    if (!most) continue;
    most.words = most.text;
    most.at = Math.max(from + most.half, Math.min(to - most.half, across(most.year)));
  }

  const last = years.length - 1;
  /** Every year is named if there is room, or else every second one. The first and the last always are. */
  const each = Math.ceil(NAMES / step);
  const lastOther = years.findLast((_, n) => others.some((o) => o.changes[n] !== undefined))!;
  const start = across(starts);
  const startWords = `${policy}, ${Math.floor(starts + 0.5)}`;
  const startLeft = fonts > 0 && start + 8 + textWidth(startWords, FONT) > width;

  return (
    <div className="similar">
      <ul className="key">
        <li>
          <svg width="26" height="16" aria-hidden="true">
            <path d="M0,8H26" stroke="var(--ink)" strokeWidth="3" />
          </svg>
          {me.name}
        </li>
        <li>
          <svg width="26" height="16" aria-hidden="true">
            <path d="M0,4H26M0,8H26M0,12H26" stroke="var(--offcut)" />
          </svg>
          {who}
          {lastOther < years.at(-1)! && `, until ${lastOther}`}
        </li>
        {gone.length > 0 && (
          <li>
            <svg width="12" height="16" aria-hidden="true">
              <path d={gone.some((g) => g.side > 0) ? "M6,13l-6,-10h12z" : "M6,3l-6,10h12z"} fill="var(--ink)" />
            </svg>
            Off the scale
          </li>
        )}
      </ul>
      <div ref={box} className="similar-drawn" role="img" aria-label={label} style={{ height: asked }} {...pointing}>
        {width > 0 && tall > 0 && (
          <svg width={width} height={high} aria-hidden="true">
            <clipPath id={clip}>
              <rect x={LEFT} y={TOP} width={room} height={tall} />
            </clipPath>
            {TICKS.map((t) => {
              const y = up(t.at * Math.LN2);
              return (
                <g key={t.name}>
                  <path d={`M${LEFT},${y}H${width}`} stroke={t.at ? "var(--seam)" : "var(--ink)"} opacity={t.at ? 0.6 : 1} />
                  <text x="0" y={y + 5}>
                    {t.at ? t.name : "Same"}
                  </text>
                </g>
              );
            })}
            <g clipPath={`url(#${clip})`} fill="none" strokeLinejoin="round">
              {others.map((line) => (
                <path key={line.id} d={path(line)} stroke="var(--offcut)" strokeWidth={others.length > 40 ? 0.7 : 1.1} />
              ))}
              {near && near.line !== me && <path d={path(near.line)} stroke="var(--ink)" strokeWidth="1.5" />}
              <path d={`M${start},${TOP}V${floor}`} stroke="var(--ink)" />
              <path d={path(me)} stroke="var(--cotton)" strokeWidth="6" />
              <path d={path(me)} stroke="var(--ink)" strokeWidth="3" />
            </g>
            <text x={startLeft ? start : start - 4} y={TOP - 8} textAnchor={startLeft ? "end" : "start"}>
              {startWords}
            </text>
            {gone.map(({ year, side, words, at }) => (
              <g key={year}>
                <path className="gone-off" d={`M${across(year)},${side > 0 ? floor : TOP}l-6,${-10 * side}h12z`} fill="var(--ink)" />
                {words && (
                  <text className="bold" x={at} y={side > 0 ? floor - 16 : TOP + 26} textAnchor="middle">
                    {words}
                  </text>
                )}
              </g>
            ))}
            {years.map(
              (year, n) =>
                (n === last || (n % each === 0 && last - n >= each)) && (
                  <text key={year} x={across(year)} y={floor + 22} textAnchor="middle">
                    {year}
                  </text>
                ),
            )}
            {/* The years compared, and how far this country's average moved from the first to the second. */}
            {[before, after].map((list) => {
              const [from, to] = [across(list[0]!) - 5, across(list.at(-1)!) + 5];
              return (
                <g key={list[0]}>
                  <path d={`M${from},${floor + 5}H${to}`} stroke="var(--ink)" strokeWidth="3" />
                  {list === after && (
                    <text x={(from + to) / 2} y={floor + 42} textAnchor="middle">
                      <tspan className="bold">{change(averaged)}</tspan>
                      {list.length > 1 && " on average"}
                    </text>
                  )}
                </g>
              );
            })}
            {near && <circle cx={near.x} cy={near.y} r="4" fill="var(--ink)" />}
          </svg>
        )}
        {near && (
          <div className="tip" style={{ bottom: high - near.y + 12, ...(near.x < width / 2 ? { left: near.x - 8 } : { right: width - near.x - 8 }) }}>
            <b>{near.line.name}</b>
            {years[near.n]}: {inYear(near.line, years[near.n]!, near.n)}
          </div>
        )}
      </div>
    </div>
  );
}
