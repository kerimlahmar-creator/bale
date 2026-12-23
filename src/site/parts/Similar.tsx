// One country against similar ones over the same years, on the doubling axis. Each line is a country's imports against
// its own average before the change, the format economists know from Abadie, Diamond and Hainmueller's Figure 4.
import { useId, useState, type PointerEvent } from "react";
import { change, span, spot, TICKS } from "../changes.ts";
import { textWidth, useFont, useSize } from "./measure.ts";
import "./similar.css";

export type Line = {
  id: string;
  name: string;
  /** ln(tonnes / the average before), one for each year. Undefined where there is no record. */
  changes: (number | undefined)[];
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

const LEFT = 58;
const TOP = 22;
const FOOT = 30;
/** A year's point is never cut in half at the edge. */
const SIDE = 7;

type Props = Lines & {
  /** At the dashed line, before the year: "New tariff". */
  policy: string;
  /** The grey lines: "29 similar countries". */
  who: string;
  high: number;
  label: string;
};

export function Similar({ years, me, others, starts, before, after, averaged, policy, who, high, label }: Props) {
  const [box, { width }] = useSize();
  const fonts = useFont("400 14px Archivo");
  const clip = useId();
  const [near, setNear] = useState<{ line: Line; n: number }>();

  const room = width - LEFT;
  const tall = high - TOP - FOOT;
  const across = (year: number) => LEFT + SIDE + ((year - years[0]!) / (years.length - 1)) * (room - 2 * SIDE);
  const up = (x: number) => TOP + tall - spot(x, tall);
  const path = ({ changes }: Line) =>
    changes.map((c, n) => (c === undefined ? "" : `${n && changes[n - 1] !== undefined ? "L" : "M"}${across(years[n]!).toFixed(1)},${up(c).toFixed(1)}`)).join("");

  /** The line nearest to the pointer in the nearest year. */
  function look(e: PointerEvent<HTMLElement>) {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    const n = Math.max(0, Math.min(years.length - 1, Math.round(((e.clientX - left - LEFT - SIDE) / (room - 2 * SIDE)) * (years.length - 1))));
    const y = e.clientY - top;
    let best: Line | undefined;
    let least = 24;
    for (const line of [me, ...others]) {
      const c = line.changes[n];
      const away = c === undefined ? Infinity : Math.abs(up(c) - y);
      if (away < least) [best, least] = [line, away];
    }
    setNear(best && { line: best, n });
  }

  // Where the average over the years compared is outside the picture: an arrow over those years, with its number. It is
  // the number that the text gives, which one year by itself would not be.
  const off = up(averaged) > TOP + tall ? 1 : up(averaged) < TOP ? -1 : 0;
  const middle = (across(after[0]!) + across(after.at(-1)!)) / 2;
  /** Over a single year the line itself is still on its way out, so the number stands beside the arrow and not over it. */
  const beside = after.length === 1;

  const tipAt = near && { x: across(years[near.n]!), y: Math.max(TOP, Math.min(TOP + tall, up(near.line.changes[near.n]!))) };
  const start = across(starts);
  const startWords = `${policy}, ${Math.floor(starts + 0.5)}`;
  const startLeft = fonts > 0 && start + 8 + textWidth(startWords, "400 14px Archivo") > width;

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
        </li>
      </ul>
      <div
        ref={box}
        className="similar-drawn"
        role="img"
        aria-label={label}
        style={{ height: high }}
        onPointerMove={look}
        onPointerDown={look}
        onPointerLeave={() => setNear(undefined)}
      >
        {width > 0 && (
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
              <path d={`M${start},${TOP}V${TOP + tall}`} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" />
              <path d={path(me)} stroke="var(--cotton)" strokeWidth="6" />
              <path d={path(me)} stroke="var(--ink)" strokeWidth="3" />
            </g>
            <text x={startLeft ? start : start - 4} y={TOP - 8} textAnchor={startLeft ? "end" : "start"}>
              {startWords}
            </text>
            {off !== 0 && (
              <g>
                <path d={`M${middle},${off > 0 ? TOP + tall : TOP}l-6,${-11 * off}h12z`} fill="var(--ink)" />
                <text className="bold" x={middle + (beside ? 11 : 0)} y={(off > 0 ? TOP + tall - 17 : TOP + 27) + (beside ? 15 * off : 0)} textAnchor={beside ? "start" : "middle"}>
                  {change(averaged)}
                </text>
              </g>
            )}
            {/* The years compared. */}
            {[before, after].map((list) => {
              const [from, to] = [across(list[0]!) - 5, across(list.at(-1)!) + 5];
              return (
                <g key={list[0]}>
                  <path d={`M${from},${TOP + tall + 5}H${to}`} stroke="var(--ink)" strokeWidth="3" />
                  <text x={(from + to) / 2} y={high - 6} textAnchor="middle">
                    {span(list)}
                  </text>
                </g>
              );
            })}
            {tipAt && <circle cx={tipAt.x} cy={tipAt.y} r="4" fill="var(--ink)" />}
          </svg>
        )}
        {near && tipAt && (
          <div className="tip" style={{ bottom: high - tipAt.y + 12, ...(tipAt.x < width / 2 ? { left: tipAt.x - 8 } : { right: width - tipAt.x - 8 }) }}>
            <b>{near.line.name}</b>
            {years[near.n]}: {change(near.line.changes[near.n]!)}
          </div>
        )}
      </div>
    </div>
  );
}
