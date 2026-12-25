// Everything the page says about one place, or about the world, worked out from the data in one go.
import type { Country } from "../data/format.ts";
import { estimatedShares, history, largerSide, partners, routes, type Partner, type Trade, type WorldRoute } from "./data.ts";
import { doubtsAbout, isWhole, oddYears, type Doubts, type Odd } from "./doubts.ts";
import type { Side } from "./link.ts";
import type { Unit } from "./numbers.ts";
import { ownTotals, type Own } from "./own.ts";
import { countedIn, missingFrom, missingYears, nameInSentence, regionOf, sentOn, WORLD } from "./places.ts";
import { sumOf, toRegions, toRows, type Row } from "./rows.ts";
import { sentence, worldSentence } from "./words.ts";

type Common = {
  years: number[];
  unit: Unit;
  /** Folds of the bale, rows of the table and colors of the arrows, in one order. */
  rows: Row[];
  /** One for each year. */
  totals: number[];
  history: { year: number; amount: number; other: number }[];
  /** Which of those years to read with care. */
  doubts: Doubts;
  /** The most in any year that can be relied on. The worth of a wire goes by it, so that it is the same in every year. */
  most: number;
  sentence: string;
};
export type PlaceFacts = Common & {
  country: Country;
  side: Side;
  partners: Partner[];
  /** What its own customs counted, for the years on the page in which that is far from the totals here. */
  own: Own[];
};
export type WorldFacts = Common & { routes: WorldRoute[] };

/**
 * The yearly file has one decimal, and the flows have all of them. Rounded from one and then from the other, a total
 * can come out a tonne apart, so a large one is always the file's. Below this, its one decimal is too coarse.
 */
const COARSE: Record<Unit, number> = { tonnes: 10, dollars: 10_000 };
const totalsOf = (list: { year: number; amount: number }[], years: number[], sums: number[], unit: Unit): number[] =>
  years.map((year, k) => {
    const kept = list.find((h) => h.year === year)?.amount ?? 0;
    return kept < COARSE[unit] ? sums[k]! : kept;
  });
const withTotals = (list: { year: number; amount: number }[], years: number[], totals: number[]) =>
  list.map((h) => (years.includes(h.year) ? { ...h, amount: totals[years.indexOf(h.year)]! } : h));

function mostOf(list: { year: number; amount: number }[], doubts: Doubts, odd: Odd[] = []): number {
  const sure = list.filter((h) => h.amount > 0 && isWhole(h.year, doubts) && !odd.some((o) => o.year === h.year));
  return Math.max(...(sure.length ? sure : list).map((h) => h.amount));
}

export function placeFacts(trade: Trade, id: string, unit: Unit, asked?: Side): PlaceFacts {
  const { atlas, years } = trade;
  const country = atlas.byId.get(id)!;
  const side = asked ?? largerSide(atlas, id, years);
  const list = partners(trade, id, side, unit);
  const kept = history(atlas, id, side, unit);
  const totals = totalsOf(kept, years, years.map((_, k) => sumOf(list, k)), unit);
  const other = history(atlas, id, side === "buys" ? "ships" : "buys", unit);
  const all = withTotals(kept, years, totals).map((h, n) => ({ ...h, other: other[n]?.amount ?? 0 }));

  const last = years.length - 1;
  const top = list.reduce<Partner | undefined>((a, b) => (!a || b.amounts[last]! > a.amounts[last]! ? b : a), undefined);
  const before = countedIn(id);
  const estimated = unit === "tonnes" ? estimatedShares(atlas, id, side) : {}; // dollars are always as recorded
  const odd = oddYears(all, unit, missingYears(id, side));
  const own = ownTotals(atlas, id, side, unit).filter((o) => !missingYears(id, side).includes(o.year));
  const [weight, disputed] = [true, false].map((only) => own.filter((o) => o.weightOnly === only).map((o) => o.year));
  const doubts = doubtsAbout(all.map((h) => h.year), id, side, { estimated: Object.keys(estimated).map(Number), odd, disputed, weight });
  const onPage = own.filter((o) => years.includes(o.year));
  return {
    country, side, years, unit, partners: list, totals, history: all, doubts, own: onPage, most: mostOf(all, doubts, odd),
    rows: toRows(list, side, regionOf(country).color),
    sentence: sentence({
      name: nameInSentence(country),
      side, unit, years, history: all,
      top: top && totals[last]! > 0 ? { name: nameInSentence(top.country), share: top.amounts[last]! / totals[last]!, guessed: top.guessed.includes(years[last]!) } : undefined,
      missing: missingFrom(id, side),
      estimated,
      odd,
      own: onPage,
      sentOn: sentOn(id),
      countedIn: before && { until: before.until, name: nameInSentence(atlas.byId.get(before.as)!) },
    }),
  };
}

export function worldFacts(trade: Trade, unit: Unit): WorldFacts {
  const { atlas, years } = trade;
  const shippers = partners(trade, WORLD, "buys", unit);
  const rows = toRegions(shippers);
  const kept = history(atlas, WORLD, "buys", unit);
  const totals = totalsOf(kept, years, years.map((_, k) => sumOf(rows, k)), unit);
  const all = withTotals(kept, years, totals).map((h) => ({ ...h, other: 0 }));
  const last = years.length - 1;
  const top = [...rows].sort((a, b) => b.amounts[last]! - a.amounts[last]!)[0];
  const doubts = doubtsAbout(all.map((h) => h.year), WORLD, undefined);
  return {
    years, unit, rows, totals, history: all, doubts, most: mostOf(all, doubts),
    routes: routes(trade, unit),
    sentence: worldSentence({ unit, years, history: all, top: top && { name: top.name, share: top.amounts[last]! / totals[last]! } }),
  };
}
