// What a reader should know beside a result: what a country charges before the change, and why part of a policy does nothing.
// Shared by the command line and the policy lab.
import type { DutyRecord, RwandaRecords } from "../data/format.ts";
import { describeDuty } from "./scenario.ts";
import type { Base, Change, Scenario } from "./types.ts";

/** Why all or part of a scenario does nothing. The first sentence sounds the same either way. */
export function exceptions(base: Base, { changes }: Scenario): string[] {
  const has = (list: string[] | "all" | "general", n: number) => typeof list === "string" || list.includes(base.ids[n]!);
  const falls = (c: Change, r: number) =>
    c.kind === "today" || (has(c.exporters, base.from[r]!) && (c.kind === "supply" || has(c.importers, base.to[r]!)));
  let free = false;
  let works = false;
  for (let r = 0; r < base.to.length; r++) {
    for (const change of changes) {
      if (!falls(change, r)) continue;
      if (base.free[r] && change.kind !== "supply" && change.kind !== "today") free = true;
      else works = true;
    }
  }
  return [
    ...(free ? ["Goods move freely inside the European Union, so clothes from other members are left out."] : []),
    ...(works ? [] : ["No trade in these years falls under this policy, so nothing changes."]),
  ];
}

/** The duty a scenario starts from. `where` is " in Kenya" when more than one country changes its policy. */
export function dutyOnRecord(duty: (Partial<DutyRecord> & Pick<DutyRecord, "percent" | "perKg" | "rule">) | undefined, where = ""): string {
  if (!duty) return `Duty${where}: not known, so it counts as zero.`;
  const deals = Object.keys(duty.deals ?? {}).length;
  const taxed = duty.percent > 0 || duty.perKg > 0;
  const recorded = duty.year !== undefined; // and not one that somebody typed in
  return [
    `Duty${where}${duty.year ? ` in ${duty.year}` : ""}: ${describeDuty(duty).replace(/,$/, "")}.`,
    ...(duty.note ? [duty.note] : []),
    ...(deals ? [`${deals} ${deals === 1 ? "country has" : "countries have"} a trade deal and may pay less.`] : []),
    ...(recorded && taxed && !deals ? [duty.all ? "In the model everyone pays this, trade deal or not." : "No trade deal is on record, so everyone pays this in the model."] : []),
    ...(duty.ban ? [`On paper: ${duty.ban}`] : []),
  ].join(" ");
}

/**
 * Said when a place sent no report of its own for some of `years`: then its partners' reports are all there is. `late` are
 * those whose report has come since.
 */
export function noReport(name: string, unreported: number[] = [], years: number[], side: "buys" | "ships" = "buys", late: number[] = []): string | undefined {
  const asked = unreported.filter((year) => years.includes(year));
  const came = asked.filter((year) => late.includes(year));
  const those = came.length > 2 && came.at(-1)! - came[0]! === came.length - 1 ? `${came[0]} to ${came.at(-1)}` : came.join(" and ");
  if (came.length && came.length === asked.length) {
    return `The report${came.length > 1 ? "s" : ""} that ${name} sent for ${those} came too late for these records, so they have only what its partners wrote down.`;
  }
  const runs: number[][] = [];
  for (const year of unreported) {
    if (runs.at(-1)?.at(-1) === year - 1) runs.at(-1)!.push(year);
    else runs.push([year]);
  }
  // The whole gap is named, not only the years that were asked about.
  const gaps = runs.filter((run) => run.some((year) => years.includes(year)));
  if (!gaps.length) return undefined;
  const each = gaps.map((run) => (run.length > 2 ? `${run[0]} to ${run.at(-1)}` : run.join(" and ")));
  const when = each.length > 1 ? `${each.slice(0, -1).join(", ")} and ${each.at(-1)}` : each[0];
  const start = `World trade records have no report from ${name} itself for ${when}`;
  const but = came.length ? ` Its own for ${those} came too late for them.` : "";
  return side === "ships"
    ? `${start}. What it shipped is only what its buyers wrote down, so some may be missing, and some may have come from another place.${but}`
    : `${start}, only what its partners reported, so some trade may be missing.${but}`;
}

/** Said when its report for some of `years` has nothing on this side of its trade: `Country.gaps`. */
export function halfReport(name: string, gaps: number[] = [], years: number[]): string | undefined {
  const asked = gaps.filter((year) => years.includes(year));
  if (!asked.length) return undefined;
  const [reports, lack] = asked.length > 1 ? ["reports", "lack"] : ["report", "lacks"];
  const those = asked.length > 1 ? `${asked.slice(0, -1).join(", ")} and ${asked.at(-1)}` : asked[0];
  return `The ${reports} that ${name} sent for ${those} ${lack} this part of its trade. World trade records have only what its partners wrote down, so some may be missing.`;
}

/** Said when more than half of what Rwanda brought in went on to DR Congo, by its own records. The model can't know that. */
export function sentOnFromRwanda(records: RwandaRecords, years: number[]): string | undefined {
  const over = (list: number[]) => years.reduce((sum, year) => sum + (list[records.years.indexOf(year)] ?? 0), 0);
  const share = over(records.toCongo) / over(records.imports);
  if (!(share > 0.5)) return undefined;
  return (
    `By Rwanda's own records, ${Math.round(100 * share)}% of the used clothes it brought in from ${years[0]} to ${years.at(-1)} ` +
    "went on to DR Congo, and those need not pay its tariff. The model does not know that."
  );
}
