// What happened to a country's imports, compared with similar countries over the same years: section 10.3 of docs/MODEL.md.
import { readFileSync } from "node:fs";
import type { Yearly } from "../src/data/format.ts";
import { members } from "../src/model/eu.ts";
import { countries } from "../src/model/node.ts";

const LAST_YEAR = 2023; // 2024 is not final
/** Countries that imported less than this a year say little about anyone else. */
export const TONNES = 500;
/** Less than this share of the base counts as this share, because zero has no logarithm. */
const FLOOR = 0.01;

const yearly: Yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8"));
const ids = countries.map((c) => c.id);
const region = new Map(countries.map((c) => [c.id, c.region]));

export const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from + k);
export const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length;
const percentile = (list: number[], share: number) => {
  const sorted = [...list].sort((a, b) => a - b);
  const place = share * (sorted.length - 1);
  const below = sorted[Math.floor(place)]!;
  return below + (place % 1) * (sorted[Math.ceil(place)]! - below);
};
export const tonnesIn = (country: string, year: number) => yearly.usedInTonnes[country]?.[yearly.years.indexOf(year)] ?? 0;
export const average = (country: string, years: number[]) => mean(years.map((y) => tonnesIn(country, y)));
export const logRatio = (now: number, base: number) => Math.log(Math.max(now / base, FLOOR));

/** `known` are the policy changes found in laws and news. The database's own changes are read here. */
export function comparing(known: { countries: string[]; effective: string }[]) {
  // Section 10.3: a country whose own rules changed cannot stand in for "nothing happened".
  const busy = new Map<string, number[]>();
  const mark = (country: string, year: number) => busy.set(country, [...(busy.get(country) ?? []), year]);
  let last: { country: string; rate: number } | undefined;
  for (const line of readFileSync("data/duties.csv", "utf8").trim().split("\n").slice(1)) {
    const [country = "", year, rate, , , , perKilo] = line.split(",");
    if (Number(perKilo) > 0) continue;
    if (last?.country === country && Math.abs(Number(rate) - last.rate) >= 10 - 1e-6) mark(country, Number(year));
    last = { country, rate: Number(rate) };
  }
  for (const e of known) for (const c of e.countries) mark(c, Number(e.effective.slice(0, 4)));

  /** No change of its own from three years before `year` to two years after it, or to the end of the window if later. */
  const quiet = (country: string, year: number, end = year) => {
    const [first, last] = [year - 3, Math.max(year + 2, end)];
    return (
      !(busy.get(country) ?? []).some((y) => y >= first && y <= last) &&
      members(first).has(country) === members(last).has(country)
    );
  };

  /** What happened to a country's imports, compared with similar countries over the same years. */
  function measure(country: string, year: number, first: number, until = LAST_YEAR, own?: Map<number, number>) {
    const baseYears = span(year - 3, year - 1);
    const windowYears = span(first, Math.min(first + 2, until, LAST_YEAR));
    const amount = (c: string, years: number[]) =>
      own && c === country ? mean(years.map((y) => own.get(y)!)) : average(c, years);
    const change = (c: string, years: number[]) => logRatio(amount(c, years), amount(c, baseYears));
    const fits = ids.filter(
      (c) =>
        c !== country &&
        average(c, baseYears) >= TONNES &&
        windowYears.every((y) => tonnesIn(c, y) > 0) &&
        quiet(c, year, windowYears.at(-1)),
    );
    const near = fits.filter((c) => region.get(c) === region.get(country));
    const wholeWorld = near.length < 5;
    const controls = wholeWorld ? fits : near;
    const effect = (c: string, years: number[]) =>
      change(c, years) - percentile(controls.filter((k) => k !== c).map((k) => change(k, years)), 0.5);
    const placebos = controls.map((c) => effect(c, windowYears));
    const happened = effect(country, windowYears);
    const normal = percentile(placebos.map(Math.abs), 0.9);
    return {
      placebos,
      row: {
        happened,
        firstYear: effect(country, [first]),
        raw: change(country, windowYears),
        normal,
        clear: Math.abs(happened) > normal,
        controls,
        wholeWorld,
        baseTonnes: amount(country, baseYears),
        baseYears,
        windowYears,
      },
    };
  }

  return { quiet, measure };
}
