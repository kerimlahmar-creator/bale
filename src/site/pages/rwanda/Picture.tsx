// The one picture of the story, which changes with the step being read. Its layers lie on top of each other, so that
// nothing on the page moves when they change. It says nothing that the text doesn't, so screen readers skip it.
import { Fragment } from "react";
import type { RwandaRecords } from "../../../data/format.ts";
import type { Row } from "../../../data/scorecard.ts";
import { Bales, type Bale, type Fold } from "../../bale/Bales.tsx";
import { span } from "../../changes.ts";
import type { Atlas } from "../../data.ts";
import { amount } from "../../numbers.ts";
import { Doubling, DoublingAxis, DoublingKey } from "../../parts/Doubling.tsx";
import { useNarrow } from "../../parts/measure.ts";
import { useSliding } from "../../parts/motion.ts";
import { Similar } from "../../parts/Similar.tsx";
import { YearStrip } from "../../parts/YearStrip.tsx";
import { linesOf } from "../scorecard/lines.ts";
import { Drawn } from "../scorecard/Rows.tsx";
import { counts, others } from "../scorecard/words.ts";
import { Months } from "./Months.tsx";
import { Stayed } from "./Stayed.tsx";
import { AFTER, BEFORE, dollars, yearsOf, type Shown, type Step, type Year } from "./story.ts";

export function Picture({ steps, now, records, atlas }: { steps: Step[]; now: number; records: RwandaRecords; atlas: Atlas }) {
  const phone = useNarrow();
  const { shown } = steps[now]!;
  // Behind the other pictures, the bales stay at the last year that was read about.
  const last = steps.slice(0, now + 1).findLast((s) => s.shown.kind === "year")!.shown;
  const layer = (kind: Step["shown"]["kind"]) => ({ className: `layer layer-${kind}`, "data-on": shown.kind === kind || undefined });
  const find = <K extends Step["shown"]["kind"]>(kind: K) => steps.map((s) => s.shown).find((s): s is Extract<Step["shown"], { kind: K }> => s.kind === kind);
  const [kilo, monthly, every, counted, similar, model] = [find("kilo"), find("months"), find("every"), find("counts"), find("similar"), find("model")];
  return (
    <div className="layers">
      {last.kind === "year" && (
        <div {...layer("year")}>
          <InYear year={last.year} look={last.look} all={yearsOf(records)} phone={phone} />
        </div>
      )}
      {kilo && (
        <div {...layer("kilo")}>
          <Kilo price={kilo.price} duties={kilo.duties} />
        </div>
      )}
      {monthly && (
        <div {...layer("months")}>
          <Months all={monthly.months} high={phone ? 84 : 180} />
        </div>
      )}
      {every && (
        <div {...layer("every")}>
          <Stayed all={every.years} about={every.about} named={every.named} high={phone ? 130 : 250} />
        </div>
      )}
      {counted && (
        <div {...layer("counts")}>
          <p className="titled">
            <b>{span(AFTER)}</b> against {span(BEFORE)}
          </p>
          {counted.counted.map((c) => (
            <Fragment key={c.name}>
              <p className="titled">{c.name}</p>
              <Doubling happened={c.change} label="" />
            </Fragment>
          ))}
          <DoublingAxis />
        </div>
      )}
      {similar && (
        <div {...layer("similar")}>
          <OneAgainstOthers row={similar.row} records={records} atlas={atlas} high={phone ? 200 : 320} />
        </div>
      )}
      {model && (
        <div {...layer("model")}>
          {model.rows.map((row) => (
            <Fragment key={row.id}>
              <p className="titled">{counts(row)}</p>
              <Drawn row={row} />
            </Fragment>
          ))}
          <DoublingAxis />
          <DoublingKey />
        </div>
      )}
    </div>
  );
}

const OneAgainstOthers = ({ row, records, atlas, high }: { row: Row; records: RwandaRecords; atlas: Atlas; high: number }) => (
  <Similar {...linesOf(row, atlas, records)} policy="New tariff" who={others(row)} high={high} label="" />
);

/** What a kilo cost, and behind it the tariff on it, before and after. */
function Kilo({ price, duties }: Pick<Extract<Shown, { kind: "kilo" }>, "price" | "duties">) {
  const longest = price + Math.max(...duties.map((d) => d.duty));
  const wide = (part: number) => ({ width: `${(100 * part) / longest}%` });
  return duties.map(({ when, words, duty }, n) => (
    <Fragment key={when}>
      <p className="titled">
        <b>{when}</b> {n === 0 && "for a kilo of used clothes"}
      </p>
      <p className="kilo">
        <span style={wide(price)}>Price {dollars(price)}</span>
        {/* The words stand in the tariff if they fit there, and after it if not. */}
        <b style={wide(duty)} data-inside={duty / longest > 0.4 || undefined}>
          <span>{words}</span>
        </b>
      </p>
    </Fragment>
  ));
}

/** What came in and what went out again, and between their ends what stayed. */
function InYear({ year, look, all, phone }: { year: Year; look?: "came" | "out"; all: Year[]; phone: boolean }) {
  const { came, out, toCongo } = year;
  const longest = Math.max(...all.map((y) => y.came));
  const ends = useSliding({ came, out });
  const fold = (id: string, name: string, amount: number, faded: boolean): Fold => ({ id, name, amount, color: "offcut", faded });
  const bales: Bale[] = [
    { id: "came", title: `Came in, ${year.year}`, folds: [fold("all", "All suppliers", came, look === "out")] },
    {
      id: "out",
      title: `Went out again, ${year.year}`,
      folds: [fold("congo", "DR Congo", toCongo, look === "came"), fold("rest", "Others", out - toCongo, look === "came")],
      below: ({ px }) => {
        const [from, to] = [ends.out! * px, ends.came! * px];
        // Its words go between its two ends if they fit there, and after them if not.
        return (
          <div className="stayed" data-inside={to - from > 170 || undefined} style={{ left: from, width: Math.max(2, to - from) }}>
            <span>Stayed: {amount(year.stayed, "tonnes")}</span>
          </div>
        );
      },
    },
  ];
  return (
    <>
      <Bales bales={bales} unit="tonnes" label="" longest={longest} colors={[]} />
      {!phone && (
        <p className="titled">
          <b>Came in, every year</b> in tonnes
        </p>
      )}
      <YearStrip history={all.map((y) => ({ year: y.year, amount: y.came }))} years={[year.year]} unit="tonnes" label="" high={phone ? 36 : undefined} labelOf={String} />
    </>
  );
}
