// The table under the drawings, and the same numbers as a CSV file.
import type { Partner } from "../../data.ts";
import type { PlaceFacts, WorldFacts } from "../../facts.ts";
import { yearInSentence, yearLabel, type Doubts } from "../../doubts.ts";
import { lacks } from "../../lists.ts";
import { brief, percent, threeDigits, type Unit } from "../../numbers.ts";
import type { TableRow } from "../../parts/Table.tsx";
import { regionOf } from "../../places.ts";

type Amounts = { amounts: number[]; guessed?: number[] };
/** What the sign before an estimate means, for under a table that has one. */
export const ESTIMATE = "≈ marks a weight that is an estimate from the price, because the one on record can’t be right.";
const last = (years: number[]) => years.length - 1;

/** One column for each year, then the share of the last one. */
export const headings = (first: string, years: number[], doubts: Doubts): string[] => [
  first,
  ...years.map((y) => yearLabel(y, doubts)),
  years.length > 1 ? `Share of ${years.at(-1)}` : "Share",
];
export function cells({ amounts, guessed = [] }: Amounts, { totals, unit, years }: Pick<PlaceFacts, "totals" | "unit" | "years">): string[] {
  const k = last(totals);
  return [...amounts.map((a, n) => (guessed.includes(years[n]!) ? `≈ ${brief(threeDigits(a), unit)}` : brief(a, unit))), totals[k]! > 0 ? percent(amounts[k]! / totals[k]!) : ""];
}

export const hasEstimate = (rows: TableRow[]): boolean => rows.some((r) => r.cells.some((c) => String(c).startsWith("≈")));

/** The largest in the last year first, and after them the folds that hold the rest of a region. */
export const rowsOf = (facts: PlaceFacts | WorldFacts): TableRow[] => {
  const { rows, totals } = facts;
  const rest = (r: { id: string }) => Number(r.id.startsWith("rest"));
  return [...rows]
    .sort((a, b) => rest(a) - rest(b) || b.amounts[last(totals)]! - a.amounts[last(totals)]!)
    .map((r) => ({ id: r.id, name: r.name, color: r.color, cells: cells(r, facts) }));
};

export const totalLine = (facts: PlaceFacts | WorldFacts): string[] => ["Total", ...cells({ amounts: facts.totals }, facts)];

/** Every partner by itself, largest first in the last year. */
export const everyone = (facts: PlaceFacts): TableRow[] => {
  const { partners, totals, side, country } = facts;
  return [...partners]
    .sort((a, b) => b.amounts[last(totals)]! - a.amounts[last(totals)]!)
    .map((p) => ({ id: p.country.id, name: p.country.name, color: regionOf(side === "buys" ? p.country : country).color, cells: cells(p, facts) }));
};

const plain = (x: number, unit: Unit) => (unit === "tonnes" ? +x.toPrecision(7) : Math.round(x));
/** "tonnes in 2023 (incomplete)". The file travels without the page, so each year takes its warning along. */
const yearHeads = ({ unit, years, doubts }: Pick<PlaceFacts, "unit" | "years" | "doubts">) =>
  years.map((y) => `${unit === "tonnes" ? "tonnes" : "US dollars"} in ${yearInSentence(y, doubts)}`);
/**
 * The last columns: the years that are not on the seller's own list or the buyer's, and those in which a weight is an
 * estimate. Dollars are always as recorded, so their file has none of the last.
 */
const lastHeads = (unit: Unit) => [...["seller", "buyer"].map((who) => `years in which the list of the ${who} has less than half of it`), ...(unit === "tonnes" ? ["years in which the weight is an estimate from the price"] : [])];
const lastCells = (unit: Unit, years: number[], { guessed, unlisted }: Pick<Partner, "guessed" | "unlisted">) =>
  [...(["seller", "buyer"] as const).map((who) => years.filter((_, k) => lacks(unlisted[k]!, who))), ...(unit === "tonnes" ? [guessed] : [])].map((list) => list.join(" and "));

export const placeCsv = ({ country, side, years, unit, partners, doubts }: PlaceFacts): (string | number)[][] => [
  ["shipped from", "bought by", "region of the shipper", ...yearHeads({ unit, years, doubts }), ...lastHeads(unit)],
  ...partners.map((p) => {
    const [from, to] = side === "buys" ? [p.country, country] : [country, p.country];
    return [from.name, to.name, regionOf(from).name, ...p.amounts.map((a) => plain(a, unit)), ...lastCells(unit, years, p)];
  }),
];
export const worldCsv = ({ years, unit, routes, doubts }: WorldFacts): (string | number)[][] => [
  ["shipped from", "bought by", "region of the shipper", ...yearHeads({ unit, years, doubts }), ...lastHeads(unit)],
  ...routes.map((r) => [r.from.name, r.to.name, regionOf(r.from).name, ...r.amounts.map((a) => plain(a, unit)), ...lastCells(unit, years, r)]),
];
