// Section 8 of docs/MODEL.md: what a solution means for each country, in tonnes and dollars.
import { dutyFactor, type Policy } from "./solve.ts";
import type { Base, Outcome, Pair, Params, Range, Solution } from "./types.ts";

/** Border cost is 26% to 35% of the shop price in Ghana, Kenya and Mozambique. An answer takes the middle, and its range all of them. */
const BORDER_IN_SHOP = { low: 0.26, middle: 0.3, high: 0.35 };
/** The range of the price in shops, from that of the price at the border. */
export function inShops({ low, high }: Range): Range {
  const ends = (price: number) => [BORDER_IN_SHOP.low, BORDER_IN_SHOP.high].map((part) => 1 + part * (price - 1));
  return { low: Math.min(...ends(low)), high: Math.max(...ends(high)) };
}

/** The outcome without its long list of routes, which is all the random draws need. */
export type Countries = Omit<Outcome, "routes" | "tariffs" | "atOldPrices" | "pricedOut">;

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
    const supply = policy.supply[i]!;
    // The new price, on what they sell now, and the clothes that they have more or fewer of.
    const sellers = sums.value.before * (supply * area(price, params.eta) + (supply - 1) / (1 + params.eta));
    return { id: base.ids[i]!, ...sums, price, sellers };
  });
  return {
    importers: importers.filter((c) => c.tonnes.before > 0),
    exporters: exporters.filter((c) => c.tonnes.before > 0),
    worldTonnes: total(exporters.map((c) => c.tonnes)),
    worldValue: total(exporters.map((c) => c.value)),
  };
}

/** For each importer, what the old and the new duties take from the trade of before, at the prices of before, as a share of its value. */
function tariffsOf(base: Base, policy: Policy, params: Params): Record<string, Pair> {
  const landed = base.ids.map(() => 0);
  const taken = base.ids.map(() => none());
  for (let r = 0; r < base.value.length; r++) {
    const to = base.to[r]!;
    const price = base.price[r]! * (1 + params.freight);
    landed[to]! += base.value[r]!;
    add(taken[to]!, ...([policy.before, policy.after].map((duties) => base.value[r]! * (dutyFactor(duties[r]!, price, 1) - 1)) as [number, number]));
  }
  return Object.fromEntries(base.ids.flatMap((id, j) => (landed[j]! > 0 ? [[id, { before: taken[j]!.before / landed[j]!, after: taken[j]!.after / landed[j]! }]] : [])));
}

/** Section 6 balances this. Section 11 says what that means for the tonnes. */
function atOldPrices(base: Base, { quantity }: Solution): Outcome["atOldPrices"] {
  const [buys, ships] = [base.ids.map(none), base.ids.map(none)];
  for (let r = 0; r < base.value.length; r++) {
    const [before, after] = [base.value[r]!, base.value[r]! * quantity[r]!];
    add(buys[base.to[r]!]!, before, after);
    add(ships[base.from[r]!]!, before, after);
  }
  const named = (pairs: Pair[]) => Object.fromEntries(base.ids.map((id, n) => [id, pairs[n]!]));
  return { buys: named(buys), ships: named(ships) };
}

export function outcomeOf(base: Base, policy: Policy, solution: Solution, params: Params): Outcome {
  return {
    ...byCountry(base, policy, solution, params),
    routes: Array.from(base.tonnes, (tonnes, r) => ({
      from: base.ids[base.from[r]!]!,
      to: base.ids[base.to[r]!]!,
      tonnes: { before: tonnes, after: tonnes * solution.quantity[r]! },
    })),
    tariffs: tariffsOf(base, policy, params),
    atOldPrices: atOldPrices(base, solution),
    pricedOut: solution.pricedOut,
  };
}
