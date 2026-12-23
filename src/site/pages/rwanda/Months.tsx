// What came in and what went out again, month by month, on one scale. The dashed line is where the new tariff begins.
import { useState, type PointerEvent } from "react";
import { bare } from "../../numbers.ts";
import { textWidth, useFont, useSize } from "../../parts/measure.ts";
import "../../parts/similar.css";
import { MONTHS, STARTS, type Month } from "./story.ts";

/** Above the first row, for the words at the line, and under each row for the years. */
const [TOP, FOOT] = [22, 24];
const POLICY = `New tariff, ${MONTHS[STARTS.month - 1]} ${STARTS.year}`;

/** `high`: the tallest column. */
export function Months({ all, high }: { all: Month[]; high: number }) {
  const [box, { width }] = useSize();
  const fonts = useFont("400 14px Archivo");
  const [near, setNear] = useState<number>();
  const step = width / all.length;
  const most = Math.max(...all.map((m) => m.came));
  const line = all.findIndex(({ year, month }) => year === STARTS.year && month === STARTS.month) * step;
  const wordsLeft = fonts > 0 && line + 8 + textWidth(POLICY, "400 14px Archivo") > width;

  function look(e: PointerEvent<HTMLElement>) {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setNear(Math.max(0, Math.min(all.length - 1, Math.floor(x / step))));
  }
  const tip = near === undefined ? undefined : all[near];

  const row = (of: "came" | "out", top: number) => {
    const floor = top + (Math.max(...all.map((m) => m[of])) / most) * high;
    return (
      <svg width={width} height={floor + FOOT}>
        {all.map((m, n) => {
          const tall = (m[of] / most) * high;
          return <rect key={n} x={n * step + 0.75} y={floor - tall} width={Math.max(1, step - 1.5)} height={tall} fill={n === near ? "var(--ink)" : "var(--offcut)"} />;
        })}
        <path d={`M0,${floor - 0.5}H${width}`} stroke="var(--ink)" />
        <path d={`M${line},${top - 5}V${floor}`} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" />
        {all.map((m, n) => m.month === 1 && (
          <text key={m.year} x={(n + 6) * step} y={floor + 17} textAnchor="middle">
            {m.year}
          </text>
        ))}
        {of === "came" && (
          <text x={wordsLeft ? line : line - 4} y={top - 9} textAnchor={wordsLeft ? "end" : "start"}>
            {POLICY}
          </text>
        )}
      </svg>
    );
  };
  return (
    <div ref={box} className="similar-drawn" onPointerMove={look} onPointerDown={look} onPointerLeave={() => setNear(undefined)}>
      <p className="titled">
        <b>Came in, every month</b> in tonnes
      </p>
      {width > 0 && row("came", TOP)}
      <p className="titled">
        <b>Went out again, every month</b>
      </p>
      {width > 0 && row("out", 6)}
      {tip && (
        <div className="tip" style={{ top: 0, ...(near! < all.length / 2 ? { left: (near! + 1) * step + 6 } : { right: width - near! * step + 6 }) }}>
          <b>
            {MONTHS[tip.month - 1]} {tip.year}
          </b>
          {bare(tip.came, "tonnes")} tonnes in, {bare(tip.out, "tonnes")} out
        </div>
      )}
    </div>
  );
}
