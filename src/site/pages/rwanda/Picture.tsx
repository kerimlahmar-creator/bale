// The one picture of the story, which changes with the step being read. Its layers lie on top of each other, so that
// nothing on the page moves when they change. It says nothing that the text doesn't, so screen readers skip it.
import { Fragment, useId, type ReactNode } from "react";
import type { RwandaRecords } from "../../../data/format.ts";
import { Bales, type Bale, type Fold } from "../../bale/Bales.tsx";
import { against, span, times } from "../../changes.ts";
import type { Atlas } from "../../data.ts";
import { amount, bare, percent } from "../../numbers.ts";
import { DoublingAxis, DoublingKey } from "../../parts/Doubling.tsx";
import { media, useMedia, useNarrow, useSize } from "../../parts/measure.ts";
import { useSliding } from "../../parts/motion.ts";
import { useOpened, usePoint } from "../../parts/point.ts";
import { Similar } from "../../parts/Similar.tsx";
import { linesOf } from "../scorecard/lines.ts";
import { Drawn } from "../scorecard/Rows.tsx";
import { counts, MEANS, others, says } from "../scorecard/words.ts";
import { Columns } from "./Columns.tsx";
import { AFTER, BEFORE, dollars, signed, STARTS, yearsOf, type Month, type Shown, type Step, type Together, type Year } from "./story.ts";

type Kind = Shown["kind"];
type Of<K extends Kind> = Extract<Shown, { kind: K }>;

/** A phone, however it is held: no room for a large name, or for sentences in a key. */
export const cramped = media("(max-width: 699px), (max-height: 519px)");

export function Picture({ steps, now, records, atlas }: { steps: Step[]; now: number; records: RwandaRecords; atlas: Atlas }) {
  const small = useMedia(cramped);
  const { shown } = steps[now]!;
  // Behind the other pictures, the bales stay at the last year that was read about.
  const last = steps.slice(0, now + 1).findLast((s) => s.shown.kind === "year")!.shown as Of<"year">;
  const layer = <K extends Kind>(kind: K, draw: (shown: Of<K>) => ReactNode, own?: Of<K>) => {
    const found = own ?? (steps.find((s) => s.shown.kind === kind)?.shown as Of<K> | undefined);
    return (
      found && (
        <div className={`layer layer-${kind}`} data-on={shown.kind === kind || undefined}>
          {draw(found)}
        </div>
      )
    );
  };
  return (
    <>
      {layer("year", ({ year, look }) => <InYear year={year} look={look} all={yearsOf(records)} />, last)}
      {layer("kilo", ({ price, duties }) => <Kilo price={price} duties={duties} />)}
      {layer("months", ({ months }) => (
        <Columns
          all={months}
          rows={[
            { title: <b>Came in, every month</b>, unit: "in tonnes", of: (m) => m.came },
            { title: <b>Went out again, every month</b>, of: (m) => m.out },
          ]}
          dark={aroundTheStart}
          tip={(m) => `${bare(m.came, "tonnes")} tonnes in, ${bare(m.out, "tonnes")} out`}
        />
      ))}
      {layer("counts", ({ counted }) => <Counted counted={counted} />)}
      {layer("every", ({ years, about, named }) => (
        <Columns all={years} rows={STAYED} dark={(y) => about.includes(y.year)} named={(y) => named.includes(y.year)} tip={sayStayed} />
      ))}
      {layer("similar", ({ row }) => <Similar {...linesOf(row, atlas, records)} policy="New tariff" who={others(row)} label="" />)}
      {layer("model", ({ rows }) => (
        <>
          {rows.map((row) => (
            <Fragment key={row.id}>
              <p className="titled judged">
                <b>{says(row).word}</b> {counts(row)}
              </p>
              <Drawn row={row} />
            </Fragment>
          ))}
          <DoublingAxis />
          <DoublingKey means={small ? undefined : MEANS} />
        </>
      ))}
      {layer("range", ({ years, model, spans }) => (
        <>
          <Columns
            all={years}
            rows={STAYED}
            dark={(y) => spans.some((s) => s.years.includes(y.year))}
            named={(y) => y.year === BEFORE.at(-1)}
            tip={sayStayed}
            model={model}
            spans={spans}
          />
          <ul className="key">
            <li>
              <Hatched />
              The model’s range<span className="wide">: {model.words}</span>
            </li>
          </ul>
        </>
      ))}
    </>
  );
}

const STAYED = [{ title: <b>Stayed in Rwanda, every year</b>, unit: "in tonnes", of: (y: Year) => y.stayed }];
const sayStayed = (y: Year) => `${bare(y.came, "tonnes")} in, ${bare(y.out, "tonnes")} out, ${signed(y.stayed)} stayed`;
/** The last month under the old tariff, and the first under the new one. */
const aroundTheStart = ({ year, month }: Month) => year === STARTS.year && (month === STARTS.month || month === STARTS.month - 1);

function Hatched() {
  const id = useId();
  return (
    <svg width="28" height="16" aria-hidden="true">
      <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="4.4" height="7" fill="var(--seam)" />
      </pattern>
      <rect x="0.75" y="0.75" width="26.5" height="14.5" fill={`url(#${id})`} stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" />
    </svg>
  );
}

/** From the end of one length of cloth to where another would end, with words on it. */
const Between = ({ from, to, inside, children }: { from: number; to: number; inside: boolean; children: ReactNode }) => (
  <div className="between" data-inside={inside || undefined} style={{ left: from, width: Math.max(2, to - from) }}>
    <span>{children}</span>
  </div>
);

/** What came in and what went out again, and between their ends what stayed. Under them, what came in every year. */
function InYear({ year, look, all }: { year: Year; look?: "came" | "out"; all: Year[] }) {
  const phone = useNarrow();
  const [box, { height }] = useSize();
  const [marked, mark] = useOpened<string>();
  const { came, out, toCongo } = year;
  const longest = Math.max(...all.map((y) => y.came));
  const ends = useSliding({ came, out });
  const fold = (id: string, name: string, amount: number, faded: boolean): Fold => ({ id, name, amount, color: "offcut", faded });
  const bales: Bale[] = [
    { id: "came", title: `Came in, ${year.year}`, folds: [fold("all", "All suppliers", came, look === "out")] },
    {
      id: "out",
      title: `Went out again, ${year.year}`,
      apart: true,
      folds: [fold("congo", "DR Congo", toCongo, look === "came"), fold("rest", "Others", out - toCongo, look === "came")],
      below: ({ px }) => {
        const [from, to] = [ends.out! * px, ends.came! * px];
        // Its words go between its two ends if they fit there, and after them if not.
        return (
          <Between from={from} to={to} inside={to - from > 190}>
            Stayed: {amount(year.stayed, "tonnes")}
          </Between>
        );
      },
    },
  ];
  return (
    <div ref={box} className="in-year">
      {/* About half of the height is for the two bales, and the rest for the years. */}
      <Bales bales={bales} unit="tonnes" label="" longest={longest} colors={[]} marked={marked ?? ""} onMark={mark} high={phone ? undefined : Math.min(150, Math.max(56, (height - 236) * 0.28))} />
      <Columns
        all={all}
        rows={[{ title: <b>Came in, every year</b>, unit: phone ? undefined : "in tonnes", of: (y) => y.came }]}
        dark={(y) => y.year === year.year}
        named={(y) => y.year === year.year}
        tip={sayStayed}
      />
    </div>
  );
}

/** Three years before the tariff and three after, for what came in and for what stayed: four bales on one scale. */
function Counted({ counted }: Pick<Of<"counts">, "counted">) {
  const phone = useNarrow();
  const [box, { height }] = useSize();
  const [marked, mark] = useOpened<string>();
  const sum = (list: Together) => list.reduce((all, i) => all + i.tonnes, 0);
  const longest = Math.max(...counted.map((c) => sum(c.before)));
  // Over each bale is its title, and under the last one what a wire stands for.
  const high = phone ? 28 : Math.min(130, Math.max(26, (height - 30 - 24) / 4 - 46));
  return (
    <div ref={box} className="counted">
      {counted.map(({ name, change, before, after }, n) => {
        const bale = (when: string, years: number[], parts: Together): Bale => ({
          id: when,
          title: `${name}, ${span(years)}`,
          apart: true,
          folds: parts.map((p) => ({ id: `${name} ${p.name}`, name: p.name, amount: p.tonnes, color: "offcut" })),
        });
        const less: Bale["below"] = ({ px }) => (
          <Between from={sum(after) * px} to={sum(before) * px} inside>
            {against(change).much}
          </Between>
        );
        return (
          <Bales
            key={name}
            bales={[bale("before", BEFORE, before), { ...bale("after", AFTER, after), below: less }]}
            unit="tonnes"
            label=""
            longest={longest}
            colors={n === counted.length - 1 ? [] : undefined}
            marked={marked ?? ""}
            onMark={mark}
            high={high}
          />
        );
      })}
    </div>
  );
}

/** What a kilo cost, and the tariff on top of it, before and after. */
function Kilo({ price, duties }: Pick<Of<"kilo">, "price" | "duties">) {
  const [box, { width, height }] = useSize();
  const [at, pointing] = usePoint();
  const small = width < 480;
  const [LEFT, TOP, FOOT] = [small ? 30 : 36, small ? 24 : 34, 28];
  const most = price + Math.max(...duties.map((d) => d.duty));
  const px = (height - TOP - FOOT) / most;
  const zero = height - FOOT;
  const slot = (width - LEFT) / duties.length;
  const wide = Math.min(slot - (small ? 12 : 40), 300);
  const near = at && Math.max(0, Math.min(duties.length - 1, Math.floor((at.x - LEFT) / slot)));
  return (
    <>
      <p className="titled">
        <b>A kilo of used clothes</b> in dollars
      </p>
      <div ref={box} className="similar-drawn kilo" {...pointing}>
        {width > 0 && px > 0 && (
          <svg width={width} height={height}>
            {Array.from({ length: Math.floor(most) + 1 }, (_, n) => (
              <g key={n}>
                <path d={`M${LEFT},${zero - n * px}H${width}`} stroke="var(--seam)" opacity="0.6" />
                <text className="scale" x={LEFT - 8} y={zero - n * px + 5} textAnchor="end">
                  ${n}
                </text>
              </g>
            ))}
            {duties.map(({ when, words, duty }, n) => {
              const middle = LEFT + (n + 0.5) * slot;
              const top = zero - (price + duty) * px;
              const inside = duty * px > 40;
              return (
                <g key={when} className="price" data-faded={(near !== undefined && near !== n) || undefined}>
                  <rect x={middle - wide / 2} y={zero - price * px} width={wide} height={price * px} fill="var(--offcut)" />
                  <rect className={n ? "raised" : undefined} x={middle - wide / 2} y={top} width={wide} height={duty * px} fill="var(--ink)" />
                  <text className="large on" x={middle} y={zero - (price * px) / 2 + 6} textAnchor="middle">
                    Price {dollars(price)}
                  </text>
                  {/* The words stand in the tariff if they fit there, and over it if not. */}
                  <text className={inside ? "large on ink" : "large"} x={middle} y={inside ? top + (duty * px) / 2 + 6 : top - 9} textAnchor="middle">
                    {words}
                  </text>
                  <text x={middle} y={zero + 19} textAnchor="middle">
                    {when}
                  </text>
                </g>
              );
            })}
            <path d={`M${LEFT},${zero - 0.5}H${width}`} stroke="var(--ink)" />
          </svg>
        )}
        {near !== undefined && (
          <div className="tip" style={{ top: Math.max(0, zero - (price + duties[near]!.duty) * px - 4), ...(near ? { right: slot - 4 } : { left: LEFT + slot - 4 }) }}>
            <b>{duties[near]!.when}</b>
            Tariff: {duties[near]!.duty < price ? `${percent(duties[near]!.duty / price)} of` : times(Math.log(duties[near]!.duty / price))} the price
          </div>
        )}
      </div>
    </>
  );
}
