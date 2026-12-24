// Section 2 of docs/MODEL.md: the starting point, which is the average of three years of trade.
import { weightedMedian } from "../data/clean.ts";
import type { Flows } from "../data/format.ts";
import { members } from "./eu.ts";
import type { Base, Duty, PresentDuty } from "./types.ts";
import { groupBy } from "./group.ts";

/** The policy lab's base. 2024 is left out because CEPII says the latest year is often incomplete. */
export const LAB_YEARS = [2021, 2022, 2023];

export const NO_DUTY: Duty = { percent: 0, perKg: 0, rule: "sum" };

/** How many times dearer or cheaper than the importer's normal price a kilo may be. */
const SPREAD = 4;

type Options = {
  /** Countries with no duty or ban among themselves. The European Union in the last base year, unless given. */
  union?: Set<string>;
};

/**
 * `flows` has one entry per base year, and `ids` names the countries its numbers stand for.
 * A country missing from `duties` has no known duty: it starts at zero and is marked as not known.
 */
export function buildBase(flows: Flows[], ids: string[], duties: Record<string, PresentDuty>, options: Options = {}): Base {
  const years = flows.map((f) => f.year).sort((a, b) => a - b);
  const union = options.union ?? members(years.at(-1)!);
  const n = ids.length;

  const sumValue = new Float64Array(n * n);
  const sumTonnes = new Float64Array(n * n);
  for (const f of flows) {
    f.from.forEach((i, k) => {
      const pair = i * n + f.to[k]!;
      sumValue[pair]! += f.value[k]!;
      sumTonnes[pair]! += f.tonnes[k]!;
    });
  }
  const pairs = [...sumValue.keys()].filter((pair) => sumValue[pair]! > 0);
  const from = Uint16Array.from(pairs, (pair) => Math.floor(pair / n));
  const to = Uint16Array.from(pairs, (pair) => pair % n);
  // Dividing by all the years, not only those with trade, is what makes a missing year count as zero.
  const value = Float64Array.from(pairs, (pair) => sumValue[pair]! / flows.length);
  const tonnes = Float64Array.from(pairs, (pair) => sumTonnes[pair]! / flows.length);

  const price = value.map((x, r) => x / tonnes[r]!); // thousand US$ per tonne is US$ per kg
  const normal = new Map<number, number>();
  for (const [j, routes] of groupBy(price.keys(), (r) => to[r]!)) {
    normal.set(j, weightedMedian(routes.map((r) => ({ x: price[r]!, w: value[r]! }))));
  }

  return {
    years,
    ids,
    from,
    to,
    value,
    tonnes,
    price: price.map((u, r) => {
      const usual = normal.get(to[r]!)!;
      return Math.min(Math.max(u, usual / SPREAD), usual * SPREAD);
    }),
    duties: ids.map((id) => duties[id] ?? NO_DUTY),
    deals: pairs.map((_, r) => {
      const percent = duties[ids[to[r]!]!]?.deals?.[ids[from[r]!]!];
      return percent === undefined ? undefined : { percent, perKg: 0, rule: "sum" };
    }),
    dutyKnown: ids.map((id) => id in duties),
    free: pairs.map((_, r) => union.has(ids[from[r]!]!) && union.has(ids[to[r]!]!)),
  };
}
