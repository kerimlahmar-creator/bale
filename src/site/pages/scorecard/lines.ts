// The lines of "Was it the tariff?", by the rule in docs/MODEL.md section 10.3: a country's imports in each year against
// its own average in the three years before the change.
import type { RwandaRecords } from "../../../data/format.ts";
import type { Row } from "../../../data/scorecard.ts";
import { changeFrom } from "../../changes.ts";
import type { Atlas } from "../../data.ts";
import type { Line, Lines } from "../../parts/Similar.tsx";
import { doubtfulYears, FIRST_YEAR, LAST_FINAL_YEAR, plainName } from "../../places.ts";

export const average = (list: number[]): number => list.reduce((sum, x) => sum + x, 0) / list.length;
/** Imports less exports in a year, from the country's own records. Below zero if more is down as going out. */
export function stayedIn({ years, imports, exports }: RwandaRecords, year: number): number {
  const n = years.indexOf(year);
  return imports[n]! - exports[n]!;
}
/** Years to show on each side of the ones compared. */
const MORE = 2;

/** `row.kept` counts imports less exports from the country's own records. The others are always from world trade records. */
export function linesOf(row: Row, { yearly, byId }: Atlas, own: RwandaRecords): Lines {
  const { baseYears, windowYears } = row;
  const first = Math.max(FIRST_YEAR, baseYears[0]! - MORE);
  const last = Math.min(LAST_FINAL_YEAR, windowYears.at(-1)! + MORE);
  const years = Array.from({ length: last - first + 1 }, (_, n) => first + n);
  const compared = (year: number) => year >= baseYears[0]! && year <= windowYears.at(-1)!;

  const bought = (id: string) => (year: number) => yearly.usedInTonnes[id]?.[yearly.years.indexOf(year)] ?? 0;
  function line(id: string, tonnes: (year: number) => number): Line {
    const base = average(baseYears.map(tonnes));
    const doubtful = doubtfulYears(id, "buys");
    return {
      id,
      name: plainName(byId.get(id)!),
      // Nothing on record may mean that the record is missing, so outside the years compared it leaves a gap.
      changes: years.map((year) => (doubtful.includes(year) || (!compared(year) && !tonnes(year)) ? undefined : changeFrom(base, tonnes(year)))),
    };
  }
  return {
    years,
    me: line(row.country, row.kept ? (year) => stayedIn(own, year) : bought(row.country)),
    others: row.controls.map((id) => line(id, bought(id))),
    // Full years count from January. A policy that started later did so in the year before its first full one.
    starts: row.first === row.year ? row.year - 0.5 : row.year,
    before: baseYears,
    after: windowYears,
    averaged: row.raw,
  };
}
