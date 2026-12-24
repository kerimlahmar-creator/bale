// The lines of "Was it the tariff?", by the rule in docs/MODEL.md section 10.3: a country's imports in each year against
// its own average in the three years before the change.
import type { RwandaRecords, Yearly } from "../../../data/format.ts";
import type { Row } from "../../../data/scorecard.ts";
import { changeFrom } from "../../changes.ts";
import type { Atlas } from "../../data.ts";
import type { Line, Lines } from "../../parts/Similar.tsx";
import { FIRST_YEAR, LAST_FINAL_YEAR, missingYears, plainName } from "../../places.ts";

export const average = (list: number[]): number => list.reduce((sum, x) => sum + x, 0) / list.length;
/** Imports less exports in a year, from the country's own records. Below zero if more is down as going out. */
export function stayedIn({ years, imports, exports }: RwandaRecords, year: number): number {
  const n = years.indexOf(year);
  return imports[n]! - exports[n]!;
}
/** The largest part that DR Congo's own reports have of what Rwanda says it sent there, in any year from `first` on. */
export const congoShare = ({ years, toCongo, congoGot }: RwandaRecords, first: number): number =>
  Math.max(...years.flatMap((year, n) => (year >= first && congoGot[n] ? [congoGot[n] / toCongo[n]!] : [])));
/** Years to show on each side of the ones compared. */
const MORE = 2;

const boughtBy = (yearly: Yearly, id: string) => (year: number) => yearly.usedInTonnes[id]?.[yearly.years.indexOf(year)] ?? 0;
/** The middle change among the similar countries, as in section 10.3, or among those left when some are taken out. */
export function middleOfOthers({ controls, baseYears, windowYears }: Row, yearly: Yearly, without: string[] = []): number {
  const changes = controls
    .filter((id) => !without.includes(id))
    .map((id) => changeFrom(average(baseYears.map(boughtBy(yearly, id))), average(windowYears.map(boughtBy(yearly, id)))))
    .sort((a, b) => a - b);
  const half = changes.length / 2;
  return half % 1 ? changes[Math.floor(half)]! : (changes[half - 1]! + changes[half]!) / 2;
}

/**
 * `row.kept` counts imports less exports from the country's own records, which are shown to their end. The others are
 * always from world trade records.
 */
export function linesOf(row: Row, { yearly, byId }: Atlas, own: RwandaRecords): Lines {
  const { baseYears, windowYears } = row;
  const first = Math.max(FIRST_YEAR, baseYears[0]! - MORE);
  const last = row.kept ? own.years.at(-1)! : Math.min(LAST_FINAL_YEAR, windowYears.at(-1)! + MORE);
  const years = Array.from({ length: last - first + 1 }, (_, n) => first + n);
  const compared = (year: number) => year >= baseYears[0]! && year <= windowYears.at(-1)!;

  function line(id: string, tonnes: (year: number) => number, missing: (year: number) => boolean): Line {
    const base = average(baseYears.map(tonnes));
    const below = years.filter((year) => !missing(year) && tonnes(year) < 0);
    return { id, name: plainName(byId.get(id)!), changes: years.map((year) => (missing(year) ? undefined : changeFrom(base, tonnes(year)))), ...(below.length && { below }) };
  }
  /** Nothing on record may mean that the record is missing, so outside the years compared it leaves a gap. */
  const onRecord = (id: string) =>
    line(id, boughtBy(yearly, id), (year) => year > LAST_FINAL_YEAR || missingYears(id, "buys").includes(year) || (!compared(year) && !boughtBy(yearly, id)(year)));
  return {
    years,
    me: row.kept ? line(row.country, (year) => stayedIn(own, year), () => false) : onRecord(row.country),
    others: row.controls.map(onRecord),
    // Full years count from January. A policy that started later did so in the year before its first full one.
    starts: row.first === row.year ? row.year - 0.5 : row.year,
    before: baseYears,
    after: windowYears,
    averaged: row.raw,
  };
}
