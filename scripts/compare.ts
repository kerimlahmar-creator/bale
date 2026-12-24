// What happened to a country's imports, compared with similar countries over the same years: section 10.3 of docs/MODEL.md.
import { readFileSync } from "node:fs";
import { members } from "../src/model/eu.ts";
import { countries, readFlows } from "../src/model/node.ts";

const LAST_YEAR = 2023; // 2024 is not final
/** Countries that imported less than this a year say little about anyone else. */
export const TONNES = 500;
/** Less than this share of the base counts as this share, because zero has no logarithm. */
const FLOOR = 0.01;

const ids = countries.map((c) => c.id);
/** The World Bank's regions. The ones in countries.json also cover places that the World Bank does not list. */
const region = new Map<string, string>(Object.entries(JSON.parse(readFileSync("data/regions.json", "utf8"))));

export const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from + k);
export const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length;
export const percentile = (list: number[], share: number) => {
  const sorted = [...list].sort((a, b) => a - b);
  const place = share * (sorted.length - 1);
  const below = sorted[Math.floor(place)]!;
  return below + (place % 1) * (sorted[Math.ceil(place)]! - below);
};
/** Every test counts tonnes. Dollars are only for the check in section 11. */
export type Unit = "tonnes" | "value";
/** What each country bought, by year. yearly.json has it too, but rounded for the charts. */
const bought = new Map(
  span(1995, LAST_YEAR).map((year) => {
    const flows = readFlows(year);
    const total = (unit: Unit) => {
      const all = new Map<string, number>();
      flows.to.forEach((j, k) => all.set(ids[j]!, (all.get(ids[j]!) ?? 0) + flows[unit][k]!));
      return all;
    };
    return [year, { tonnes: total("tonnes"), value: total("value") }] as const;
  }),
);
export const tonnesIn = (country: string, year: number) => bought.get(year)!.tonnes.get(country) ?? 0;
export const average = (country: string, years: number[], unit: Unit = "tonnes") => mean(years.map((y) => bought.get(y)![unit].get(country) ?? 0));
export const logRatio = (now: number, base: number) => Math.log(Math.max(now / base, FLOOR));

/** `known` are the policy changes found in laws and news. The database's own changes are read here. */
export function comparing(known: { countries: string[]; effective: string }[]) {
  // A country whose own rules changed cannot stand in for "nothing happened". A move into or out of a duty per kilo
  // counts too: the database cannot value those, so nobody can tell from it whether the duty itself moved.
  const busy = new Map<string, number[]>();
  const mark = (country: string, year: number) => busy.set(country, [...(busy.get(country) ?? []), year]);
  let last: { country: string; rate: number } | undefined;
  for (const line of readFileSync("data/duties.csv", "utf8").trim().split("\n").slice(1)) {
    const [country = "", year, rate] = line.split(",");
    if (last?.country === country && Math.abs(Number(rate) - last.rate) >= 10 - 1e-6) mark(country, Number(year));
    last = { country, rate: Number(rate) };
  }
  for (const e of known) for (const c of e.countries) mark(c, Number(e.effective.slice(0, 4)));

  /**
   * No change of its own from three years before `year` to two years after it, or to the end of the window if later. It
   * did not join or leave the European Union in one of those years either. The records of who was in it start in 1995.
   */
  const quiet = (country: string, year: number, end = year) => {
    const [first, last] = [year - 3, Math.max(year + 2, end)];
    return (
      !(busy.get(country) ?? []).some((y) => y >= first && y <= last) &&
      members(Math.max(first - 1, 1995)).has(country) === members(last).has(country)
    );
  };

  /** What happened to a country's imports, compared with similar countries over the same years. */
  function measure(country: string, year: number, first: number, until = LAST_YEAR, { own, unit = "tonnes" }: { own?: Map<number, number>; unit?: Unit } = {}) {
    const baseYears = span(year - 3, year - 1);
    const windowYears = span(first, Math.min(first + 2, until, LAST_YEAR));
    const amount = (c: string, years: number[]) =>
      own && c === country ? mean(years.map((y) => own.get(y)!)) : average(c, years, unit);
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
