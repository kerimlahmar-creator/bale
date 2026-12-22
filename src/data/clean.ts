// Weights in customs data are sometimes badly wrong. BACI has Switzerland sending Mozambique
// 2.4 million tonnes in 2016 for $2.6 million, half the world's trade at a tenth of a cent a kilo.
// Dollar values are far more reliable, so a weight that implies an impossible price is replaced.
//
// The rule is fixed and the same for every year and country:
//   1. The year's normal price is the median price per kilo, weighted by value.
//   2. A flow priced below 1/8 or above 8 times the normal price has its weight replaced.
//   3. So has a flow with no weight at all.
//   4. The new weight is the value divided by the exporter's own median price that year,
//      or the year's normal price when the exporter has fewer than 5 believable flows.

export type RawFlow = { year: number; from: string; to: string; value: number; tonnes: number };
export type CleanFlow = RawFlow & { replaced: boolean };

export const LIMIT = 8;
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

/** Cleans the flows of one year. */
export function cleanYear(flows: RawFlow[]): CleanFlow[] {
  const priced = flows.filter((f) => f.tonnes > 0 && f.value > 0);
  const normal = weightedMedian(priced.map((f) => ({ x: f.value / f.tonnes, w: f.value })));
  const believable = (f: RawFlow) =>
    f.tonnes > 0 && f.value / f.tonnes >= normal / LIMIT && f.value / f.tonnes <= normal * LIMIT;

  const byExporter = Map.groupBy(flows.filter(believable), (f) => f.from);
  const price = (from: string) => {
    const own = byExporter.get(from) ?? [];
    return own.length >= ENOUGH ? weightedMedian(own.map((f) => ({ x: f.value / f.tonnes, w: f.value }))) : normal;
  };
  return flows.map((f) =>
    believable(f) ? { ...f, replaced: false } : { ...f, tonnes: f.value / price(f.from), replaced: true },
  );
}
