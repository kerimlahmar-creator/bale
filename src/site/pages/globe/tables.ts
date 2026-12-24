// The table under the drawings, and the same numbers as a CSV file.
import type { PlaceFacts, WorldFacts } from "../../facts.ts";
import { yearLabel, type Doubts } from "../../doubts.ts";
import { brief, percent, type Unit } from "../../numbers.ts";
import type { TableRow } from "../../parts/Table.tsx";
import { regionOf } from "../../places.ts";

type Amounts = { amounts: number[] };
const last = (years: number[]) => years.length - 1;

/** One column for each year, then the share of the last one. */
export const headings = (first: string, years: number[], doubts: Doubts): string[] => [
  first,
  ...years.map((y) => yearLabel(y, doubts)),
  years.length > 1 ? `Share of ${years.at(-1)}` : "Share",
];
export function cells({ amounts }: Amounts, totals: number[], unit: Unit): string[] {
  const k = last(totals);
  return [...amounts.map((a) => brief(a, unit)), totals[k]! > 0 ? percent(amounts[k]! / totals[k]!) : ""];
}

/** The largest in the last year first, and after them the folds that hold the rest of a region. */
export const rowsOf = ({ rows, totals, unit }: PlaceFacts | WorldFacts): TableRow[] => {
  const rest = (r: { id: string }) => Number(r.id.startsWith("rest"));
  return [...rows]
    .sort((a, b) => rest(a) - rest(b) || b.amounts[last(totals)]! - a.amounts[last(totals)]!)
    .map((r) => ({ id: r.id, name: r.name, color: r.color, cells: cells(r, totals, unit) }));
};

export const totalLine = ({ totals, unit }: PlaceFacts | WorldFacts): string[] => ["Total", ...cells({ amounts: totals }, totals, unit)];

/** Every partner by itself, largest first in the last year. */
export const everyone = ({ partners, totals, unit, side, country }: PlaceFacts): TableRow[] =>
  [...partners]
    .sort((a, b) => b.amounts[last(totals)]! - a.amounts[last(totals)]!)
    .map((p) => ({ id: p.country.id, name: p.country.name, color: regionOf(side === "buys" ? p.country : country).color, cells: cells(p, totals, unit) }));

const plain = (x: number, unit: Unit) => (unit === "tonnes" ? +x.toPrecision(7) : Math.round(x));
const units = (unit: Unit) => (unit === "tonnes" ? "tonnes" : "US dollars");

export const placeCsv = ({ country, side, years, unit, partners }: PlaceFacts): (string | number)[][] => [
  ["shipped from", "bought by", "region of the shipper", ...years.map((y) => `${units(unit)} in ${y}`)],
  ...partners.map((p) => {
    const [from, to] = side === "buys" ? [p.country, country] : [country, p.country];
    return [from.name, to.name, regionOf(from).name, ...p.amounts.map((a) => plain(a, unit))];
  }),
];
export const worldCsv = ({ years, unit, routes }: WorldFacts): (string | number)[][] => [
  ["shipped from", "bought by", "region of the shipper", ...years.map((y) => `${units(unit)} in ${y}`)],
  ...routes.map((r) => [r.from.name, r.to.name, regionOf(r.from).name, ...r.amounts.map((a) => plain(a, unit))]),
];
