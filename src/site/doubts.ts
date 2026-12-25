// Years to read with care, and why. A chart draws them hollow, and the words beside their numbers give the reason.
import type { Side } from "./link.ts";
import type { Unit } from "./numbers.ts";
import { LAST_FINAL_YEAR, missingYears } from "./places.ts";

/** In the order that they are named, the most serious first. */
const DOUBTS = ["incomplete", "possibly a mistake", "disputed", "weight disputed", "not final", "partly estimated"] as const;
export type Doubt = (typeof DOUBTS)[number];
/** By year. A year that is simply on record is not in it. */
export type Doubts = Record<number, Doubt[]>;

/** A year that stands out: how many times as much as in the year before it, and as in the year after it. */
export type Odd = { year: number; before: number; after: number };
/** It stands out when it is more than this many times above both of its neighbors, or below both. */
const TIMES = 3;
/** Small amounts jump up and down anyway. */
const LEAST: Record<Unit, number> = { tonnes: 1000, dollars: 1_000_000 };

/**
 * Years that jump away from both neighbors and straight back. Angola bought 134,000 tonnes in 2013, 481,000 in 2014 and
 * 123,000 in 2015. `without` are the years with most of it missing, which say nothing about the years beside them.
 */
export function oddYears(history: { year: number; amount: number }[], unit: Unit, without: number[] = []): Odd[] {
  return history.slice(1, -1).flatMap((here, n) => {
    const [last, next] = [history[n]!, history[n + 2]!];
    if (next.year > LAST_FINAL_YEAR || [last, here, next].some((y) => y.amount <= 0 || without.includes(y.year))) return [];
    const [before, after] = [here.amount / last.amount, here.amount / next.amount];
    const above = Math.min(before, after) > TIMES && here.amount >= LEAST[unit];
    const below = Math.max(before, after) < 1 / TIMES && Math.min(last.amount, next.amount) >= LEAST[unit];
    return above || below ? [{ year: here.year, before, after }] : [];
  });
}

/** `estimated` are the years in which a quarter or more of the amount is an estimate, and `disputed` those in which its own customs counted far more or less, or only weighed it (`weight`). */
export function doubtsAbout(years: number[], place: string, side: Side | undefined, { estimated = [], odd = [], disputed = [], weight = [] }: { estimated?: number[]; odd?: Odd[]; disputed?: number[]; weight?: number[] } = {}): Doubts {
  const missing = missingYears(place, side);
  const doubts: Doubts = {};
  for (const year of years) {
    const is: Record<Doubt, boolean> = {
      incomplete: missing.includes(year),
      "possibly a mistake": odd.some((o) => o.year === year),
      disputed: disputed.includes(year) && !missing.includes(year),
      "weight disputed": weight.includes(year) && !missing.includes(year),
      "not final": year > LAST_FINAL_YEAR && !missing.includes(year),
      "partly estimated": estimated.includes(year),
    };
    const found = DOUBTS.filter((d) => is[d]);
    if (found.length) doubts[year] = found;
  }
  return doubts;
}

/** All of the year is in the records, as far as anyone can tell. */
export const isWhole = (year: number, doubts: Doubts): boolean => !doubts[year]?.some((d) => d === "incomplete" || d === "not final");

/** For the scale of a chart: what may be a mistake must not make everything else small. Then only `shown` years of those count. */
export function largest(history: { year: number; amount: number }[], doubts: Doubts, shown: number[] = []): number {
  const kept = history.filter((h) => shown.includes(h.year) || !doubts[h.year]?.includes("possibly a mistake"));
  return Math.max(0, ...kept.map((h) => h.amount));
}

/** "2024, not final". A year is never shown without its warning. `most` is how many of them there is room for. */
export const yearLabel = (year: number, doubts: Doubts = {}, most?: number): string => [year, ...(doubts[year] ?? []).slice(0, most)].join(", ");
/** The same inside a sentence: "2024 (not final)". One route is an estimate or it is not, so its year is never "partly estimated". */
export function yearInSentence(year: number, doubts: Doubts = {}, route = false): string {
  const said = (doubts[year] ?? []).filter((d) => !route || d !== "partly estimated");
  return said.length ? `${year} (${said.join(", ")})` : String(year);
}

/** What is said about these years, for a key: "possibly a mistake, not final or partly estimated". */
export function reasons(years: number[], doubts: Doubts): string {
  const said = DOUBTS.filter((d) => years.some((y) => doubts[y]?.includes(d)));
  return [said.slice(0, -1).join(", "), said.at(-1)].filter(Boolean).join(" or ");
}
