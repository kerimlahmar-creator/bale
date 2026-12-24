// Section 2 of docs/MODEL.md, "Repairing weights". Dollar values are more reliable than weights in customs data, so where a
// weight is wrong the dollars are kept, and the weight is worked out from the usual price. The rule is fixed and the same for
// every year and country.
import { groupBy } from "../model/group.ts";

export type RawFlow = { year: number; from: string; to: string; value: number; tonnes: number };
export type CleanFlow = RawFlow & { replaced: boolean };
/** What is wrong with a weight, if anything, and the weight that the usual price would give instead. */
export type JudgedFlow = RawFlow & { fault: "missing" | "impossible" | "odd" | null; instead: number };

/** A price this many times below the year's normal price is impossible. One this many times above it is odd. */
export const IMPOSSIBLE = 8;
/** A price this many times above or below what is usual on the same route is odd. */
export const UNUSUAL = 4;
/** Flows behind an exporter's own price, and years behind a route's usual price. */
const ENOUGH = 5;

/** The name of a flow in data/weights-checked.csv. */
export const nameOf = (f: { year: number; from: string; to: string }) => `${f.year} ${f.from} ${f.to}`;

export function weightedMedian(pairs: { x: number; w: number }[]): number {
  const sorted = [...pairs].sort((a, b) => a.x - b.x);
  const half = sorted.reduce((sum, p) => sum + p.w, 0) / 2;
  let sum = 0;
  for (const p of sorted) {
    sum += p.w;
    if (sum >= half) return p.x;
  }
  throw new Error("weightedMedian needs at least one pair");
}

/** Takes every year at once, because a route is compared with its own other years. */
export function judgeWeights(flows: RawFlow[]): JudgedFlow[] {
  const price = (f: RawFlow) => f.value / f.tonnes;
  const middlePrice = (list: RawFlow[]) => weightedMedian(list.map((f) => ({ x: price(f), w: f.value })));
  const priced = flows.filter((f) => f.tonnes > 0 && f.value > 0);
  const normal = new Map([...groupBy(priced, (f) => f.year)].map(([year, list]) => [year, middlePrice(list)]));
  /** The price as a multiple of that year's normal price. */
  const times = (f: RawFlow) => price(f) / normal.get(f.year)!;

  // What is usual on a route, as a multiple of each year's normal price. Every year counts once.
  const route = (f: RawFlow) => `${f.from} ${f.to}`;
  const usual = new Map<string, number>();
  for (const [key, list] of groupBy(priced.filter((f) => times(f) >= 1 / IMPOSSIBLE), route)) {
    if (list.length >= ENOUGH) usual.set(key, weightedMedian(list.map((f) => ({ x: times(f), w: 1 }))));
  }

  const faultOf = (f: RawFlow): JudgedFlow["fault"] => {
    if (!(f.tonnes > 0)) return "missing";
    if (!(times(f) >= 1 / IMPOSSIBLE)) return "impossible";
    const here = usual.get(route(f));
    const odd = here === undefined ? times(f) > IMPOSSIBLE : times(f) > here * UNUSUAL || times(f) < here / UNUSUAL;
    return odd ? "odd" : null;
  };

  const exporter = (f: RawFlow) => `${f.year} ${f.from}`;
  const own = new Map<string, number>();
  for (const [key, list] of groupBy(priced.filter((f) => faultOf(f) === null), exporter)) {
    if (list.length >= ENOUGH) own.set(key, middlePrice(list));
  }
  const usualPrice = (f: RawFlow) =>
    usual.has(route(f)) ? usual.get(route(f))! * normal.get(f.year)! : (own.get(exporter(f)) ?? normal.get(f.year)!);

  return flows.map((f) => ({ ...f, fault: faultOf(f), instead: f.value / usualPrice(f) }));
}

/** Replaces weights that are missing or impossible, and the odd ones that no customs office is behind (their names). */
export function repairWeights(flows: RawFlow[], unbacked: ReadonlySet<string>): CleanFlow[] {
  return judgeWeights(flows).map(({ fault, instead, ...f }) => {
    const replaced = fault === "odd" ? unbacked.has(nameOf(f)) : fault !== null;
    return replaced ? { ...f, tonnes: instead, replaced } : { ...f, replaced };
  });
}
