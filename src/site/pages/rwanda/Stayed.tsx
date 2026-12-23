// What stayed in the country in every year on record. A year in which more went out than came in hangs below the line.
import { useState, type PointerEvent } from "react";
import { bare } from "../../numbers.ts";
import { textWidth, useFont, useSize } from "../../parts/measure.ts";
import "../../parts/similar.css";
import { MONTHS, signed, STARTS, type Year } from "./story.ts";

/** Above the tallest column for its number, and under the lowest for the years. */
const [TOP, FOOT] = [44, 24];
const POLICY = `New tariff, ${MONTHS[STARTS.month - 1]} ${STARTS.year}`;

/** `about`: the years the text is about, in ink. `named`: the years with their number beside the column. `high`: the tallest column. */
export function Stayed({ all, about, named, high }: { all: Year[]; about: number[]; named: number[]; high: number }) {
  const [box, { width }] = useSize();
  const fonts = useFont("400 14px Archivo");
  const [near, setNear] = useState<number>();
  const step = width / all.length;
  const most = Math.max(...all.map((y) => y.stayed));
  const least = Math.min(0, ...all.map((y) => y.stayed));
  const px = high / most;
  const zero = TOP + high;
  const floor = zero - least * px + (least < 0 ? 20 : 0);
  // The tariff began in the middle of a year, so the line goes through the middle of that year's column.
  const line = (all.findIndex((y) => y.year === STARTS.year) + (STARTS.month - 1) / 12) * step;
  const wordsLeft = fonts > 0 && line + 8 + textWidth(POLICY, "400 14px Archivo") > width;

  function look(e: PointerEvent<HTMLElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setNear(Math.max(0, Math.min(all.length - 1, Math.floor(x / step))));
  }
  const tip = near === undefined ? undefined : all[near];

  return (
    <>
      <p className="titled">
        <b>Stayed in Rwanda, every year</b> in tonnes
      </p>
      <div ref={box} className="similar-drawn" onPointerMove={look} onPointerDown={look} onPointerLeave={() => setNear(undefined)}>
        {width > 0 && (
          <svg width={width} height={floor + FOOT}>
            {all.map(({ year, stayed }, n) => {
              const tall = Math.max(1.5, Math.abs(stayed) * px);
              const middle = (n + 0.5) * step;
              return (
                <g key={year}>
                  <rect x={n * step + 1} y={stayed < 0 ? zero : zero - tall} width={step - 2} height={tall} fill={about.includes(year) || n === near ? "var(--ink)" : "var(--offcut)"} />
                  {named.includes(year) && (
                    <text className="bold" x={middle} y={stayed < 0 ? zero + tall + 16 : zero - tall - 6} textAnchor="middle">
                      {signed(stayed)}
                    </text>
                  )}
                  {(year % 5 === 0 || n === all.length - 1) && (
                    <text x={middle} y={floor + 17} textAnchor="middle">
                      {year}
                    </text>
                  )}
                </g>
              );
            })}
            <path d={`M0,${zero - 0.5}H${width}`} stroke="var(--ink)" />
            <path d={`M${line},${TOP - 22}V${zero}`} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" />
            <text x={wordsLeft ? line : line - 4} y={TOP - 28} textAnchor={wordsLeft ? "end" : "start"}>
              {POLICY}
            </text>
          </svg>
        )}
        {tip && (
          <div className="tip" style={{ top: 0, ...(near! < all.length / 2 ? { left: (near! + 1) * step + 6 } : { right: width - near! * step + 6 }) }}>
            <b>{tip.year}</b>
            {bare(tip.came, "tonnes")} in, {bare(tip.out, "tonnes")} out, {signed(tip.stayed)} stayed
          </div>
        )}
      </div>
    </>
  );
}
