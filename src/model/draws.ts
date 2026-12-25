// Section 9 of docs/MODEL.md: the model's numbers, how unsure we are of each, and the range that follows.
import { byCountry, inShops, type Countries } from "./outcome.ts";
import { solve, type Policy } from "./solve.ts";
import type { Actors, Base, ExporterOutcome, ImporterOutcome, Params, Range, Ranges } from "./types.ts";

type Spread = { middle: number; low: number; high: number };

/** `low` and `high` are the 5th and 95th percentiles. Where each number comes from is in section 9. */
export const NUMBERS = {
  sigma: { middle: 1.7, low: 1.1, high: 2.6 },
  epsilon: { middle: 1, low: 0.5, high: 2 },
  eta: { middle: 0.4, low: 0.1, high: 1.5 },
  choke: { middle: 6.5, low: 4.4, high: 9.8 },
  freight: { middle: 0.1, low: 0.035, high: 0.29 },
  newPerUsed: { middle: 0.45, low: 0.35, high: 0.63 },
} satisfies Record<string, Spread>;

/** The headline number uses these. */
export const MIDDLE: Params = {
  sigma: NUMBERS.sigma.middle,
  epsilon: NUMBERS.epsilon.middle,
  eta: NUMBERS.eta.middle,
  choke: NUMBERS.choke.middle,
  freight: NUMBERS.freight.middle,
  newPerUsed: NUMBERS.newPerUsed.middle,
};

/** A small seeded generator of numbers from 0 to 1 (mulberry32). Math.random cannot be given a seed. */
export function generator(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * A draw from a triangle peaking at `middle`. The document gives its 5th and 95th percentiles, not its ends,
 * so the ends are moved out until 5% of the triangle lies beyond each.
 */
function triangular({ middle, low, high }: Spread, random: number): number {
  let left = middle - low;
  let right = high - middle;
  for (let n = 0; n < 50; n++) {
    const tail = 0.05 * (left + right);
    left = middle - low + Math.sqrt(tail * left);
    right = high - middle + Math.sqrt(tail * right);
  }
  const width = left + right;
  return random < left / width
    ? middle - left + Math.sqrt(random * width * left)
    : middle + right - Math.sqrt((1 - random) * width * right);
}

/** With `epsilon` given, every draw uses it and only the other five numbers vary. */
export function drawParams(random: () => number, epsilonGiven?: number): Params {
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const lognormal = ({ middle, low, high }: Spread) => middle * Math.exp((normal() * Math.log(high / low)) / 3.29);
  let sigma: number;
  let epsilon: number;
  do {
    sigma = lognormal(NUMBERS.sigma);
    epsilon = epsilonGiven ?? lognormal(NUMBERS.epsilon);
  } while (sigma < 1.05 || epsilon > sigma);
  return {
    sigma,
    epsilon,
    eta: lognormal(NUMBERS.eta),
    choke: lognormal(NUMBERS.choke),
    freight: lognormal(NUMBERS.freight),
    newPerUsed: triangular(NUMBERS.newPerUsed, random()),
  };
}

/** The 5th and 95th percentile, by linear interpolation between the two nearest results. */
export function rangeOf(results: number[]): Range {
  const sorted = Float64Array.from(results).sort();
  const at = (share: number) => {
    const place = share * (sorted.length - 1);
    const below = sorted[Math.floor(place)]!;
    return below + (place % 1) * (sorted[Math.ceil(place)]! - below);
  };
  return { low: at(0.05), high: at(0.95) };
}

/**
 * Solves the model once per draw and returns the ranges. It pauses after every draw and hands over how many are
 * done, so that a worker can report progress or give up. The seed is fixed: a scenario always shows the same
 * range, and two scenarios differ because of the policy, not because of the luck of the draw.
 */
export function* drawing(
  base: Base,
  policy: Policy,
  draws: number,
  { seed = 1, epsilon, actors }: { seed?: number; epsilon?: number; actors?: Actors } = {},
): Generator<number, Ranges> {
  if (!(draws >= 1)) throw new Error("A range needs at least one random draw.");
  const random = generator(seed);
  const results: Countries[] = [];
  for (let n = 1; n <= draws; n++) {
    const params = drawParams(random, epsilon);
    results.push(byCountry(base, policy, solve(base, policy, params), params));
    yield n;
  }

  const importers = results[0]!.importers.map(({ id }, k) => {
    const range = (pick: (c: ImporterOutcome) => number) => rangeOf(results.map((r) => pick(r.importers[k]!)));
    return {
      id,
      tonnes: range((c) => c.tonnes.after),
      value: range((c) => c.value.after),
      revenue: range((c) => c.revenue.after),
      borderPrice: range((c) => c.borderPrice),
      shopPrice: inShops(range((c) => c.borderPrice)),
      buyers: range((c) => c.buyers),
      newClothes: range((c) => c.newClothes),
    };
  });
  const exporters = results[0]!.exporters.map(({ id }, k) => {
    const range = (pick: (c: ExporterOutcome) => number) => rangeOf(results.map((r) => pick(r.exporters[k]!)));
    return {
      id,
      tonnes: range((c) => c.tonnes.after),
      value: range((c) => c.value.after),
      price: range((c) => c.price),
      sellers: range((c) => c.sellers),
    };
  });
  /** The countries of one side that the scenario is about, added up within each draw. */
  const sums = <C extends { id: string }>(side: (r: Countries) => C[], ids: string[] = []) => {
    const wanted = new Set(ids);
    const theirs = results.map((r) => side(r).filter((c) => wanted.has(c.id)));
    return (pick: (c: C) => number) => rangeOf(theirs.map((list) => list.reduce((sum, c) => sum + pick(c), 0)));
  };
  const buying = sums((r) => r.importers, actors?.buyers);
  const mine = new Set(actors?.buyers);
  const selling = sums((r) => r.exporters, actors?.sellers);
  const shipping = new Set(actors?.sellers);
  return {
    draws,
    importers,
    exporters,
    worldTonnes: rangeOf(results.map((r) => r.worldTonnes.after)),
    worldSellers: rangeOf(results.map((r) => r.exporters.reduce((sum, c) => sum + c.sellers, 0))),
    otherBuyers: rangeOf(results.map((r) => r.importers.reduce((sum, c) => (mine.has(c.id) ? sum : sum + c.buyers), 0))),
    otherSellers: rangeOf(results.map((r) => r.exporters.reduce((sum, c) => (shipping.has(c.id) ? sum : sum + c.sellers), 0))),
    together: {
      buyers: {
        tonnes: buying((c) => c.tonnes.after),
        value: buying((c) => c.value.after),
        revenue: buying((c) => c.revenue.after),
        buyers: buying((c) => c.buyers),
        newClothes: buying((c) => c.newClothes),
      },
      sellers: {
        tonnes: selling((c) => c.tonnes.after),
        value: selling((c) => c.value.after),
        sellers: selling((c) => c.sellers),
      },
    },
  };
}

/** The same without pauses. */
export function drawRanges(base: Base, policy: Policy, draws = 400, seed?: number, actors?: Actors): Ranges {
  const work = drawing(base, policy, draws, { seed, actors });
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
