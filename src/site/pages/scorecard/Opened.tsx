// What a row opens to: whether the tariff can explain what happened, the numbers, the bales before and after, and sources.
import { useMemo } from "react";
import type { RwandaRecords } from "../../../data/format.ts";
import type { Row } from "../../../data/scorecard.ts";
import { Bales, type Bale } from "../../bale/Bales.tsx";
import { change, span, times } from "../../changes.ts";
import { loadAtlas, partners, type Atlas } from "../../data.ts";
import { writeLink } from "../../link.ts";
import { amount, bare } from "../../numbers.ts";
import { ownStart, ownTotals } from "../../own.ts";
import { useTrade } from "../../parts/hooks.ts";
import { Similar } from "../../parts/Similar.tsx";
import { Failed, Waiting } from "../../parts/small.tsx";
import { nameInSentence, plainName, REGIONS } from "../../places.ts";
import { sumOf, toRows } from "../../rows.ts";
import { loadRwanda, useLoaded } from "./files.ts";
import { congoShare, average, linesOf, stayedIn } from "./lines.ts";
import { compared, curl, list, missed, moreOut, others, ownCustoms, range, said, wasTested } from "./words.ts";

/** What its own customs counted, in the years of the row in which that is far from the tonnes here. */
const ownIn = (atlas: Atlas, { country, baseYears, windowYears }: Row) =>
  ownTotals(atlas, country, "buys", "tonnes").filter((o) => baseYears.includes(o.year) || windowYears.includes(o.year));

const loadLines = () => Promise.all([loadAtlas(), loadRwanda()]).then(([atlas, own]) => ({ atlas, own }));

/** `because` is the reason for the row's word, where the row itself does not say it. */
export function Opened({ row, name, because }: { row: Row; name: string; because?: string }) {
  const { got, failed, retry } = useLoaded(loadLines);
  const lines = useMemo(() => got && linesOf(row, got.atlas, got.own), [got, row]);
  const text = compared(row, name);
  // A test that counts has its own sum for this. Of the others it is only said that the two sides' records are far apart.
  const theirs = ownCustoms(row, name) ?? (got && !row.kept ? ownStart(name, "buys", ownIn(got.atlas, row), "is counted here").join(" ") : undefined);
  const facts = [
    ["The model said", said(row)],
    ["Its range", range(row)],
    ["What happened", change(row.happened)],
    ["In the first full year alone", change(row.firstYear)],
    ...(row.ban ? [] : [["The model was off by a factor of", missed(row)]]),
    ["Normal ups and downs", `up to ${times(row.normal)}`],
    ["Tonnes a year before", bare(row.baseTonnes, "tonnes")],
  ];
  return (
    <div className="opened">
      <div className="opened-parts">
        <div>
          <h4>Was it the {row.ban ? "new rule" : "tariff"}?</h4>
          <p>
            {text} {because}
          </p>
          {got && lines ? (
            <>
              <Similar {...lines} policy={row.ban ? "New rule" : "New tariff"} who={others(row)} high={300} label={text} />
              <p className="note">
                Each line is a country’s imports in tonnes, against its own average in {span(row.baseYears)}.
                {row.kept && ` For ${name} it is imports less exports, from its own reports.`}
              </p>
              <details>
                <summary>{row.wholeWorld ? "The countries it is compared with" : "The similar countries"}</summary>
                <p>{list(lines.others.toSorted((a, b) => a.name.localeCompare(b.name)).map((l) => nameInSentence(got.atlas.byId.get(l.id)!)))}.</p>
              </details>
            </>
          ) : failed ? (
            <Failed what="The chart’s data" onRetry={retry} />
          ) : (
            <Waiting>Loading the chart.</Waiting>
          )}
          {(row.caution || theirs) && (
            <>
              <h4>Worth knowing</h4>
              {row.caution && <p>{curl(row.caution)}</p>}
              {theirs && <p>{theirs}</p>}
            </>
          )}
          {row.corrected && (
            <>
              <h4>Corrected after the first scores</h4>
              <p>
                {curl(row.corrected.why)} {wasTested(row)}
              </p>
            </>
          )}
        </div>
        <div>
          <h4>The numbers</h4>
          <dl>
            {facts.map(([what, number]) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>{number}</dd>
              </div>
            ))}
          </dl>
          <h4>Before and after</h4>
          {row.kept ? got && <Stayed row={row} name={name} own={got.own} /> : <Bought row={row} name={name} />}
          <h4>Sources</h4>
          <ul className="sources">
            {row.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url}>{curl(s.title)}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

const title = (row: Row, before: boolean) => span(before ? row.baseYears : row.windowYears);
const perYear = (years: number[]) => (years.length > 1 ? "a year" : undefined);

/** Two bales, each the average of the years compared, with a fold for each large supplier. */
function Bought({ row, name }: { row: Row; name: string }) {
  const years = [...row.baseYears, ...row.windowYears];
  const { trade, failed, retry } = useTrade(years);
  if (!trade) return failed ? <Failed what="The trade data" onRetry={retry} /> : <Waiting>Loading the trade data.</Waiting>;

  const cut = row.baseYears.length;
  const means = partners(trade, row.country, "buys", "tonnes").map((p) => ({ ...p, amounts: [average(p.amounts.slice(0, cut)), average(p.amounts.slice(cut))] }));
  const rows = toRows(means, "buys", "ink");
  const bales = [true, false].map((before, k): Bale => ({
    id: String(k),
    title: title(row, before),
    per: perYear(before ? row.baseYears : row.windowYears),
    folds: rows.map((r) => ({ id: r.id, name: r.name, short: r.short, color: r.color, amount: r.amounts[k]! })),
  }));
  const said = `${name} imported ${amount(sumOf(rows, 0), "tonnes")} a year in ${title(row, true)}, and ${amount(sumOf(rows, 1), "tonnes")} a year in ${title(row, false)}.`;
  const link = writeLink({ place: row.country, years: [row.baseYears.at(-1)!, row.first], side: "buys", unit: "tonnes" });
  return (
    <>
      <Bales bales={bales} unit="tonnes" label={said} colors={REGIONS.filter((region) => rows.some((r) => r.color === region.color))} />
      <p>
        <a href={`../${link}`}>
          {plainName(trade.atlas.byId.get(row.country)!)} in {row.baseYears.at(-1)} and {row.first}, on the globe
        </a>
      </p>
    </>
  );
}

/** What stayed is a difference of two totals, which don't say where it was shipped from. So it is one plain cloth. */
function Stayed({ row, name, own }: { row: Row; name: string; own: RwandaRecords }) {
  const mean = (years: number[]) => average(years.map((year) => stayedIn(own, year)));
  const bales = [true, false].map((before, k): Bale => {
    const years = before ? row.baseYears : row.windowYears;
    return { id: String(k), title: title(row, before), per: perYear(years), folds: [{ id: "all", name: "Stayed", amount: Math.max(0, mean(years)), color: "offcut" }] };
  });
  return (
    <>
      <Bales bales={bales} unit="tonnes" label={`${bales.map((b) => `${amount(b.folds[0]!.amount, "tonnes")} stayed in ${name} in an average year in ${b.title}`).join(", and ")}.`} colors={[]} />
      <p className="note">
        Imports less exports, from {name}’s own reports. These are totals that don’t say where it was shipped from, so it is one plain cloth.{" "}
        Only {name} has those exports on paper: DR Congo, where most of them went, never reports more than {Math.ceil(100 * congoShare(own, row.first))}% of them.{" "}
        {moreOut(row.windowYears.map((year) => ({ year, stayed: stayedIn(own, year) })), mean(row.baseYears))}
      </p>
    </>
  );
}
