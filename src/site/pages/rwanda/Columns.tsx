// Columns side by side, one for each month or year, with a scale beside them. A thin line shows where the new tariff
// begins. It fills the box it is in.
import { useId, type ReactNode } from "react";
import { bare } from "../../numbers.ts";
import { textWidth, useFont, useSize } from "../../parts/measure.ts";
import { usePoint } from "../../parts/point.ts";
import "../../parts/similar.css";
import { MONTHS, signed, STARTS, type Shown, type Span } from "./story.ts";

const FONT = "400 14px Archivo";
const BOLD = "700 14px Archivo";
const POLICY = `New tariff, ${MONTHS[STARTS.month - 1]} ${STARTS.year}`;
/** Under the columns, for the names of the years. */
const YEARS = 22;

type Props<T> = {
  all: T[];
  /** One above the other and on one scale. */
  rows: { title?: ReactNode; /** After the title, unless the words at the line need that room. */ unit?: string; of: (item: T) => number }[];
  /** In ink: what the text is about. */
  dark?: (item: T) => boolean;
  /** With its number. */
  named?: (item: T) => boolean;
  tip: (item: T) => ReactNode;
  /** Hatched and dashed: where the columns would end by the model. */
  model?: Extract<Shown, { kind: "range" }>["model"];
  spans?: Span[];
};

/** The lines of the scale, in round tonnes: no more than eight, not too close to read, and at least one. */
function linesFor(most: number, px: number): number[] {
  const round = [100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000].filter((step) => step <= most);
  const step = round.find((step) => step * px >= 34 && step * 8 >= most) ?? round.at(-1)!;
  return Array.from({ length: Math.floor(most / step) + 1 }, (_, n) => n * step);
}

export function Columns<T extends { year: number; month?: number }>({ all, rows, dark, named, tip, model, spans }: Props<T>) {
  const id = useId();
  const [box, { width, height }] = useSize();
  const fonts = useFont(FONT);
  const [at, pointing] = usePoint();

  const small = width < 480;
  /** Little room: nothing between the title and the columns, and the words at the line stand beside the title. */
  const low = height < 130;
  const left = small ? 42 : 52;
  const step = (width - left) / all.length;
  const x = (n: number) => left + n * step;
  const near = at && Math.max(0, Math.min(all.length - 1, Math.floor((at.x - left) / step)));

  // From the top of each row: its title, the words at the line, a number over a column, the columns, and the years.
  const titleHigh = small ? 22 : 26;
  const spansHigh = spans ? 32 : 0;
  const sizes = rows.map(({ title, of }, k) => {
    const values = all.map(of);
    const [most, least] = [Math.max(...values), Math.min(0, ...values)];
    const above = (title ? titleHigh : 0) + (low ? 5 : (k ? 4 : 22) + (named ? 20 : 4));
    const numberUnder = all.some((item) => of(item) < 0 && named?.(item)) ? 20 : 0;
    return { most, least, above, under: numberUnder + YEARS + spansHigh };
  });
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const px = (height - sum(sizes.map((s) => s.above + s.under))) / sum(sizes.map((s) => s.most - s.least));

  // A year's column stands for all of it, so a tariff from July goes through the middle.
  const first = all.findIndex(({ year, month = STARTS.month }) => year === STARTS.year && month === STARTS.month);
  const line = x(first + (all[0]!.month ? 0 : (STARTS.month - 1) / 12));
  const wordsLeft = fonts > 0 && line + 8 + textWidth(POLICY, FONT) > width;

  /** The middle of a year's column or columns. */
  const middle = (year: number) => (all.findIndex((i) => i.year === year) + (all.findLastIndex((i) => i.year === year) + 1)) / 2;
  const years = [...new Set(all.map((i) => i.year))];
  const roomy = x(middle(years[1]!)) - x(middle(years[0]!)) >= 38;
  const written = years.filter((year) => roomy || year === years[0] || year === years.at(-1) || (year % 5 === 0 && years.at(-1)! - year > 2));

  const highs = sizes.map((s) => s.above + (s.most - s.least) * px + s.under);
  const drawn = sizes.map(({ most, least, above }, k) => {
    const top = sum(highs.slice(0, k));
    const zero = top + above + most * px;
    return { ...rows[k]!, k, top, zero, floor: zero - least * px, foot: top + highs[k]! - YEARS - spansHigh, scale: linesFor(most, px) };
  });
  const tall = near === undefined ? 0 : drawn[0]!.zero - Math.max(0, drawn[0]!.of(all[near]!)) * px;

  return (
    <div ref={box} className="similar-drawn columns" {...pointing}>
      {width > 0 && px > 0 && (
        <svg width={width} height={height}>
          {drawn.map(({ k, of, zero, foot, floor, scale, top }) => (
            <g key={k}>
              {scale.map((tonnes) => (
                <g key={tonnes}>
                  {tonnes > 0 && <path d={`M${left},${zero - tonnes * px}H${width}`} stroke="var(--seam)" opacity="0.6" />}
                  <text className="scale" x={left - 8} y={zero - tonnes * px + 5} textAnchor="end">
                    {bare(tonnes, "tonnes")}
                  </text>
                </g>
              ))}
              {model && (
                <>
                  {/* The same hatching as on a bale that the model packed. */}
                  <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="4.4" height="7" fill="var(--seam)" />
                  </pattern>
                  <rect
                    x={x(all.findIndex((i) => i.year === model.from))}
                    y={zero - model.most * px}
                    width={x(all.length) - x(all.findIndex((i) => i.year === model.from)) - 1}
                    height={(model.most - model.least) * px}
                    fill={`url(#${id})`}
                    stroke="var(--ink)"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                </>
              )}
              {all.map((item, n) => {
                const tonnes = of(item);
                const long = Math.max(1.5, Math.abs(tonnes) * px);
                return (
                  <rect
                    key={n}
                    className="column"
                    x={x(n) + (step > 20 ? 1 : 0.75)}
                    y={tonnes < 0 ? zero : zero - long}
                    width={step - (step > 20 ? 2 : 1.5)}
                    height={long}
                    fill={(near === undefined ? dark?.(item) : n === near) ? "var(--ink)" : "var(--offcut)"}
                  />
                );
              })}
              <path d={`M${left},${zero - 0.5}H${width}`} stroke="var(--ink)" />
              <path d={`M${line},${top + (low ? 4 : (rows[k]!.title ? titleHigh : 0) + (k ? 0 : 20))}V${floor}`} stroke="var(--ink)" />
              {k === 0 && (
                <text
                  x={low ? line + 6 : wordsLeft ? line : line - 4}
                  y={top + (low ? 16 : (rows[k]!.title ? titleHigh : 0) + 14)}
                  textAnchor={wordsLeft && !low ? "end" : "start"}
                >
                  {POLICY}
                </text>
              )}
              {!low &&
                all.map((item, n) => {
                  const tonnes = of(item);
                  // Over its column, but clear of the line.
                  const beside = x(n + 0.5) < line ? line - 5 - textWidth(signed(tonnes), BOLD) / 2 : Infinity;
                  return (
                    named?.(item) && (
                      <text key={n} className="bold" x={Math.min(x(n + 0.5), beside)} y={tonnes < 0 ? zero - tonnes * px + 16 : zero - tonnes * px - 6} textAnchor="middle">
                        {signed(tonnes)}
                      </text>
                    )
                  );
                })}
              {written.map((year) => (
                <text key={year} x={x(middle(year))} y={foot + 17} textAnchor="middle">
                  {year}
                </text>
              ))}
              {spans?.map(({ years: list, words }) => {
                const [from, to] = [x(all.findIndex((i) => i.year === list[0])) + 3, x(all.findIndex((i) => i.year === list.at(-1)) + 1) - 3];
                return (
                  <g key={words}>
                    <path d={`M${from},${foot + 27}H${to}`} stroke="var(--ink)" strokeWidth="3" />
                    <text className="bold" x={(from + to) / 2} y={foot + 47} textAnchor="middle">
                      {words}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
      )}
      {width > 0 && drawn.map(({ k, title, unit, top }) => title && (
        <p key={k} className="titled" style={{ top }}>
          {title} {!low && unit}
        </p>
      ))}
      {near !== undefined && (
        <div className="tip" style={{ top: Math.max(0, Math.min(tall - 12, height - 60)), ...(near < all.length / 2 ? { left: x(near + 1) + 6 } : { right: width - x(near) + 6 }) }}>
          <b>
            {all[near]!.month && MONTHS[all[near]!.month! - 1]} {all[near]!.year}
          </b>
          {tip(all[near]!)}
        </div>
      )}
    </div>
  );
}
