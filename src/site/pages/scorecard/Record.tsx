// The changes that a program picked: what the model said against what happened, as dots, and beside them the table.
// Same scale both ways. docs/research/design-references.md, part 1.9.
import { Fragment, useId, useState } from "react";
import { verdict, type Row } from "../../../data/scorecard.ts";
import { change, REACH, TICKS } from "../../changes.ts";
import { textWidth, useFont, useNarrow } from "../../parts/measure.ts";
import { DoublingAxis } from "../../parts/Doubling.tsx";
import { Opened } from "./Opened.tsx";
import { Drawn, Opener, useOpen, type Names } from "./Rows.tsx";
import { policy, said, says, UNCLEAR } from "./words.ts";

export function Record({ rows, names }: { rows: Row[]; names: Names }) {
  const [marked, setMarked] = useState<string>();
  return (
    <div className="record">
      <div>
        <p>
          Each dot is one tariff change. On the slanted line the model was exactly right, and on the flat line nothing happened. A dot that is nearer to the
          slanted line, measured straight up or down, is one where the model beat guessing “no change”.
        </p>
        <p className="note">Grey dots are changes that were too small to judge.</p>
      </div>
      <Dots rows={rows} names={names} marked={marked} onMark={setMarked} />
      <table className="table record-table">
        <caption className="unseen">Big tariff changes on record. Each row opens.</caption>
        <thead>
          <tr>
            <th scope="col">Country</th>
            <th scope="col" className="number">
              Model
            </th>
            <th scope="col" className="number">
              Happened
            </th>
            <th scope="col">Verdict</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <TableRow key={row.id} row={row} name={names(row.country)} marked={marked === row.id} onMark={setMarked} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableRow({ row, name, marked, onMark }: { row: Row; name: string; marked: boolean; onMark: (id?: string) => void }) {
  const { open, flip, ref } = useOpen(row.id);
  const panel = useId();
  const { word, because } = says(row);
  return (
    <Fragment>
      <tr
        id={row.id}
        ref={ref}
        className="test-line"
        data-marked={marked || undefined}
        data-open={open || undefined}
        onClick={flip}
        onPointerEnter={(e) => e.pointerType === "mouse" && onMark(row.id)}
        onPointerLeave={(e) => e.pointerType === "mouse" && onMark(undefined)}
      >
        <th scope="row">
          <Opener open={open} panel={panel}>
            <b>{name}</b> {row.year}
          </Opener>
          <span className="note">{policy(row)}</span>
        </th>
        <td className="number">{said(row)}</td>
        <td className="number">{change(row.happened)}</td>
        <td data-unclear={word === UNCLEAR || undefined}>{word}</td>
      </tr>
      <tr id={panel} hidden={!open} className="record-open">
        {open && (
          <td colSpan={4}>
            <Opened row={row} name={name} because={because}>
              <h3 className="unseen">
                {name} {row.year}
              </h3>
              <DoublingAxis />
              <Drawn row={row} />
            </Opened>
          </td>
        )}
      </tr>
    </Fragment>
  );
}

type Dot = { row: Row; x: number; y: number; judged: boolean };
const LEFT = 78;
/** For the names of the two lines, outside the picture, where no dot can cover them. */
const RIGHT = 72;
const TOP = 26;
const FOOT = 50;
const RADIUS = 6;
/** A phone's screen, less its edges. On one that is narrower still the whole drawing shrinks. */
const PHONE = 343;

function Dots({ rows, names, marked, onMark }: { rows: Row[]; names: Names; marked?: string; onMark: (id?: string) => void }) {
  const phone = useNarrow();
  const fonts = useFont("600 14px Archivo");
  // The model's numbers are small, so the picture is as wide as they need and as tall as the others do.
  const reach = (values: number[]) => (Math.max(...values.map(Math.abs)) / Math.LN2 > 1.1 ? REACH : 1.2);
  const [wide, tall] = [reach(rows.map((r) => r.model)), reach(rows.map((r) => r.happened))];
  const scale = phone ? (PHONE - LEFT - RIGHT) / 2 / wide : Math.min(110, 480 / 2 / wide);
  const [width, height] = [2 * wide * scale, 2 * tall * scale];
  const across = (x: number) => LEFT + width / 2 + (x / Math.LN2) * scale;
  const up = (x: number) => TOP + height / 2 - (x / Math.LN2) * scale;
  const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

  const dots = rows
    .map((row): Dot => ({ row, x: clamp(across(row.model), LEFT, LEFT + width), y: up(row.happened), judged: verdict(row) !== "Can't tell" }))
    .sort((a, b) => Number(a.judged) - Number(b.judged));
  const past = (y: number) => (y < TOP + RADIUS ? 1 : y > TOP + height - RADIUS ? -1 : 0);

  // Names stand on the outer side of their dots, if there is room. The changes that could be judged have theirs from the
  // start, and one that would touch the name above it moves down a little, or is left out.
  const isLeft = ({ row, x }: Dot) => x < across(0) && x - 12 - textWidth(names(row.country), "600 14px Archivo") > LEFT - 12;
  const beside = (d: Dot) => clamp(d.y, TOP + 6, TOP + height - 4);
  const named: { dot: Dot; y: number }[] = [];
  for (const dot of dots.filter((d) => fonts && d.judged).sort((a, b) => a.y - b.y)) {
    const above = named.findLast((n) => isLeft(n.dot) === isLeft(dot));
    const y = Math.max(beside(dot), above ? above.y + 17 : 0);
    if (y - beside(dot) < 14) named.push({ dot, y });
  }
  const pointed = dots.filter((d) => d.row.id === marked).map((dot) => ({ dot, y: beside(dot) }));
  const slant = Math.min(wide, tall) * Math.LN2;
  const lines = [
    { at: 0, words: ["Nothing", "happened"] },
    { at: slant, words: ["Exactly", "right"] },
  ];

  const size = [LEFT + width + RIGHT, TOP + height + FOOT] as const;
  return (
    <svg
      className="dots"
      width={size[0]}
      height={size[1]}
      viewBox={`0 0 ${size.join(" ")}`}
      role="img"
      aria-label="What the model said against what happened. The same numbers are in the table."
    >
      {TICKS.filter((t) => Math.abs(t.at) < tall).map((t) => (
        <g key={t.name}>
          <path d={`M${LEFT},${up(t.at * Math.LN2)}h${width}`} stroke={t.at ? "var(--seam)" : "var(--ink)"} opacity={t.at ? 0.6 : 1} />
          <text x="0" y={up(t.at * Math.LN2) + 5}>
            {t.name}
          </text>
        </g>
      ))}
      {TICKS.filter((t) => Math.abs(t.at) < wide).map((t) => (
        <g key={t.name}>
          <path d={`M${across(t.at * Math.LN2)},${TOP}v${height}`} stroke="var(--seam)" opacity="0.6" />
          <text x={across(t.at * Math.LN2)} y={TOP + height + 18} textAnchor="middle">
            {t.name}
          </text>
        </g>
      ))}
      <path d={`M${across(-slant)},${up(-slant)}L${across(slant)},${up(slant)}`} stroke="var(--ink)" strokeWidth="1.5" />
      <text x="0" y="14" className="bold">
        What happened
      </text>
      <text x={LEFT + width / 2} y={TOP + height + 42} textAnchor="middle" className="bold">
        What the model said
      </text>
      {lines.map(({ at, words }) => (
        <text key={at} x={across(at && slant) + (at ? 8 : width / 2 + 8)} y={up(at) - 3}>
          {words.map((word, n) => (
            <tspan key={word} x={across(at && slant) + (at ? 8 : width / 2 + 8)} dy={n * 16}>
              {word}
            </tspan>
          ))}
        </text>
      ))}
      {dots.map(({ row, x, y, judged }) => {
        const side = past(y);
        const paint = judged ? "var(--ink)" : "var(--offcut)";
        return (
          <g
            key={row.id}
            opacity={marked && marked !== row.id ? 0.35 : 1}
            onPointerEnter={(e) => e.pointerType === "mouse" && onMark(row.id)}
            onPointerLeave={(e) => e.pointerType === "mouse" && onMark(undefined)}
          >
            {/* Easier to point at than the dot alone. */}
            <circle cx={x} cy={clamp(y, TOP, TOP + height)} r="13" fill="transparent" />
            {side ? (
              <path d={`M${x},${side > 0 ? TOP : TOP + height}l-6,${side * 11}h12z`} fill={paint} />
            ) : (
              <circle cx={x} cy={y} r={RADIUS} fill={paint} stroke="var(--cotton)" strokeWidth="1.5" />
            )}
          </g>
        );
      })}
      {(marked ? pointed : named).map(({ dot, y }) => (
        <text key={dot.row.id} x={dot.x + (isLeft(dot) ? -12 : 12)} y={y + 5} textAnchor={isLeft(dot) ? "end" : "start"} className="bold">
          {names(dot.row.country)}
        </text>
      ))}
    </svg>
  );
}
