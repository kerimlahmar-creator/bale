// Turns a list of partners into the rows that the bale, the globe and the table all share, in one order.
import type { Partner } from "./data.ts";
import type { Side } from "./link.ts";
import { regionOf, REGIONS, shortName, type Color } from "./places.ts";

export type Row = {
  /** A country's id, or "rest-…" for a fold that holds several. */
  id: string;
  name: string;
  /** For tags that have to be small. */
  short: string;
  color: Color;
  /** One for each year shown. */
  amounts: number[];
  /** How many countries are in it. */
  count: number;
  /** The years in which the weight of one country's trade is an estimate. */
  guessed?: number[];
};

/** How many partners get a fold of their own, counted over all the years shown. */
export const NAMED = 8;

const add = (list: Partner[]) => list[0]?.amounts.map((_, k) => list.reduce((sum, p) => sum + p.amounts[k]!, 0)) ?? [];
const one = (p: Partner, color: Color): Row => ({
  id: p.country.id, name: p.country.name, short: shortName(p.country), color, amounts: p.amounts, count: 1, guessed: p.guessed,
});
/** Several countries in one fold. */
const together = (id: string, name: string, short: string, color: Color, list: Partner[]): Row[] =>
  list.length ? [{ id, name, short, color, amounts: add(list), count: list.length }] : [];

/**
 * `partners` comes sorted, largest first over the years shown, so two bales side by side keep the same order.
 * Suppliers are grouped by region in the fixed order, each region ending with the rest of it.
 * Buyers are not: everything in their bale left one country, so it is all `color`.
 */
export function toRows(partners: Partner[], side: Side, color: Color, named = NAMED): Row[] {
  const big = partners.slice(0, named);
  const small = partners.slice(named);
  if (side === "ships") return [...big.map((p) => one(p, color)), ...together("rest", small.length > 1 ? `${small.length} other buyers` : "1 other buyer", "The rest", color, small)];
  return REGIONS.flatMap((region) => {
    const here = (p: Partner) => regionOf(p.country) === region;
    const own = big.filter(here);
    const rest = small.filter(here);
    const [name, short] = own.length ? [`Rest of ${region.name.replace(/^Middle/, "the Middle")}`, region.rest] : [region.name, region.name];
    return [...own.map((p) => one(p, region.color)), ...together(`rest-${region.color}`, name, short, region.color, rest)];
  });
}

/** The world's bale: one fold for each region that shipped. */
export const toRegions = (shippers: Partner[]): Row[] =>
  REGIONS.flatMap((region) => {
    const here = shippers.filter((p) => regionOf(p.country) === region);
    return here.length ? [{ id: region.color, name: region.name, short: region.name, color: region.color, amounts: add(here), count: here.length }] : [];
  });

export const sumOf = (rows: { amounts: number[] }[], k: number): number => rows.reduce((sum, r) => sum + (r.amounts[k] ?? 0), 0);

/** Text for a CSV file. Quotes only what needs them. */
export const toCsv = (lines: (string | number)[][]): string =>
  lines.map((cells) => cells.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replaceAll('"', '""')}"` : c)).join(",")).join("\n") + "\n";
