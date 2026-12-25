// Section 8 of docs/MODEL.md: what a solution means for each country, in tonnes and dollars.
import type { Policy } from "./solve.ts";
import type { Base, Outcome, Pair, Params, Range, Solution } from "./types.ts";

/** Border cost is 26% to 35% of the shop price in Ghana, Kenya and Mozambique. An answer takes the middle, and its range all of them. */
const BORDER_IN_SHOP = { low: 0.26, middle: 0.3, high: 0.35 };
/** The range of the price in shops, from that of the price at the border. */
export function inShops({ low, high }: Range): Range {
  const ends = (price: number) => [BORDER_IN_SHOP.low, BORDER_IN_SHOP.high].map((part) => 1 + part * (price - 1));
  return { low: Math.min(...ends(low)), high: Math.max(...ends(high)) };
}

/** The outcome without its long list of routes, which is all the random draws need. */
export type Countries = Omit<Outcome, "routes" | "pricedOut">;

const none = (): Pair => ({ before: 0, after: 0 });
const add = (pair: Pair, before: number, after: number) => {
  pair.before += before;
  pair.after += after;
};
const total = (pairs: Pair[]) => pairs.reduce((sum, p) => (add(sum, p.before, p.after), sum), none());

/** The integral of x^power from 1 to `end`: the area beside a demand or supply curve. */
const area = (end: number, power: number) =>
  Math.abs(power + 1) < 1e-9 ? Math.log(end) : (end ** (power + 1) - 1) / (power + 1);

export function byCountry(base: Base, policy: Policy, solution: Solution, params: Params): Countries {
  const landed = 1 + params.freight;
  const buying = base.ids.map(() => ({ tonnes: none(), value: none(), revenue: none(), spending: 0 }));
  const selling = base.ids.map(() => ({ tonnes: none(), value: none() }));
  for (let r = 0; r < base.value.length; r++) {
    const buyer = buying[base.to[r]!]!;
    const seller = selling[base.from[r]!]!;
    const tonnes = base.tonnes[r]!;
    const value = base.value[r]!;
    const newTonnes = tonnes * solution.quantity[r]!;
    const newValue = value * solution.quantity[r]! * solution.exportPrice[base.from[r]!]!;
    add(buyer.tonnes, tonnes, newTonnes);
    add(seller.tonnes, tonnes, newTonnes);
    add(buyer.value, value, newValue);
    add(seller.value, value, newValue);
    add(
      buyer.revenue,
      (solution.dutyBefore[r]! - 1) * value * landed,
      (solution.dutyAfter[r]! - 1) * newValue * landed,
    );
    buyer.spending += value * landed * solution.dutyBefore[r]!;
  }

  const importers = buying.map(({ spending, ...sums }, j) => {
    const borderPrice = solution.importPrice[j]!;
    return {
      id: base.ids[j]!,
      ...sums,
      borderPrice,
      shopPrice: 1 + BORDER_IN_SHOP.middle * (borderPrice - 1),
      buyers: -spending * area(borderPrice, -params.epsilon),
      newClothes: params.newPerUsed * (sums.tonnes.before - sums.tonnes.after),
    };
  });
  const exporters = selling.map((sums, i) => {
    const price = solution.exportPrice[i]!;
    return { id: base.ids[i]!, ...sums, price, sellers: policy.supply[i]! * sums.value.before * area(price, params.eta) };
  });
  return {
    importers: importers.filter((c) => c.tonnes.before > 0),
    exporters: exporters.filter((c) => c.tonnes.before > 0),
    worldTonnes: total(exporters.map((c) => c.tonnes)),
    worldValue: total(exporters.map((c) => c.value)),
  };
}

export function outcomeOf(base: Base, policy: Policy, solution: Solution, params: Params): Outcome {
  return {
    ...byCountry(base, policy, solution, params),
    routes: Array.from(base.tonnes, (tonnes, r) => ({
      from: base.ids[base.from[r]!]!,
      to: base.ids[base.to[r]!]!,
      tonnes: { before: tonnes, after: tonnes * solution.quantity[r]! },
    })),
    pricedOut: solution.pricedOut,
  };
}
