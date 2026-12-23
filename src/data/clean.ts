// Section 2 of docs/MODEL.md, "Repairing weights". Weights in customs data are sometimes badly wrong, while dollar values
// are far more reliable, so a weight that cannot be right is replaced and the dollars are kept. The rule is fixed and the
// same for every year and country.

export type RawFlow = { year: number; from: string; to: string; value: number; tonnes: number };
export type CleanFlow = RawFlow & { replaced: boolean };

/** A price this many times above or below the year's normal price is impossible. */
export const IMPOSSIBLE = 8;
/** A price this many times above or below what is usual on the same route is wrong too. */
export const UNUSUAL = 4;
/** Flows behind an exporter's own price, and years behind a route's usual price. */
const ENOUGH = 5;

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

const within = (x: number, middle: number, times: number) => x >= middle / times && x <= middle * times;

/** Takes every year at once, because a route is compared with its own other years. */
export function repairWeights(flows: RawFlow[]): CleanFlow[] {
  const price = (f: RawFlow) => f.value / f.tonnes;
  const middlePrice = (list: RawFlow[]) => weightedMedian(list.map((f) => ({ x: price(f), w: f.value })));
  const priced = flows.filter((f) => f.tonnes > 0 && f.value > 0);
  const normal = new Map([...Map.groupBy(priced, (f) => f.year)].map(([year, list]) => [year, middlePrice(list)]));
  const possible = priced.filter((f) => within(price(f), normal.get(f.year)!, IMPOSSIBLE));

  // What is usual on a route, as a multiple of each year's normal price. Every year counts once.
  const route = (f: RawFlow) => `${f.from} ${f.to}`;
  const usual = new Map<string, number>();
  for (const [key, list] of Map.groupBy(possible, route)) {
    if (list.length >= ENOUGH) usual.set(key, weightedMedian(list.map((f) => ({ x: price(f) / normal.get(f.year)!, w: 1 }))));
  }
  const usualPrice = (f: RawFlow) => (usual.has(route(f)) ? usual.get(route(f))! * normal.get(f.year)! : undefined);
  const right = new Set(possible.filter((f) => within(price(f), usualPrice(f) ?? price(f), UNUSUAL)));

  const exporter = (f: RawFlow) => `${f.year} ${f.from}`;
  const own = new Map<string, number>();
  for (const [key, list] of Map.groupBy(right, exporter)) if (list.length >= ENOUGH) own.set(key, middlePrice(list));

  return flows.map((f) =>
    right.has(f)
      ? { ...f, replaced: false }
      : { ...f, tonnes: f.value / (usualPrice(f) ?? own.get(exporter(f)) ?? normal.get(f.year)!), replaced: true },
  );
}
