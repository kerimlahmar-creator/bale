// Sections 4 to 7 of docs/MODEL.md: duties, demand, supply and bans, solved for the prices at which
// every exporter sells exactly what it wants to sell.
//
// One letter per kind of index: i is an exporter, j an importer, r a route from i to j.
import { NO_DUTY } from "./base.ts";
import type { Base, Duty, Params, Scenario, Solution } from "./types.ts";

/** A scenario spelled out for every route, so that the solver never has to look a country up. */
export type Policy = {
  before: Duty[];
  after: Duty[];
  banned: boolean[];
  /** z_i, by country. */
  supply: Float64Array;
};

/**
 * On each route the importer's latest duty or ban counts, and an exporter's own ban holds whatever the importer
 * does. Routes inside the European Union never change.
 */
export function policyFor(base: Base, scenario: Scenario): Policy {
  const at = new Map(base.ids.map((id, n) => [id, n]));
  const find = (id: string) => {
    const n = at.get(id);
    if (n === undefined) throw new Error(`There is no country with the code ${id}.`);
    return n;
  };
  const listed = (list: string[] | "all" | "general") => {
    if (list === "all" || list === "general") return () => true;
    const numbers = new Set(list.map(find));
    return (n: number) => numbers.has(n);
  };

  const before = Array.from(base.to, (j, r) => (base.free[r] ? NO_DUTY : (base.deals[r] ?? base.duties[j]!)));
  const after = [...before];
  const bannedByBuyer = before.map(() => false);
  const bannedBySeller = before.map(() => false);
  const supply = new Float64Array(base.ids.length).fill(1);
  for (const change of scenario.changes) {
    if (change.kind === "supply") {
      for (const id of change.exporters) supply[find(id)] = change.factor;
      continue;
    }
    const sells = listed(change.kind === "today" ? "all" : change.exporters);
    const buys = listed(change.importers);
    for (let r = 0; r < before.length; r++) {
      if (base.free[r] || !sells(base.from[r]!) || !buys(base.to[r]!)) continue;
      if (change.kind === "exportBan") {
        bannedBySeller[r] = true;
        continue;
      }
      bannedByBuyer[r] = change.kind === "ban";
      if (change.kind !== "duty") after[r] = before[r]!;
      else after[r] = change.exporters === "general" ? orDeal(change.duty, base.deals[r]) : change.duty;
    }
  }
  return { before, after, banned: bannedByBuyer.map((ban, r) => ban || bannedBySeller[r]!), supply };
}

/** What a supplier pays when the general duty changes: its trade deal, unless the new duty is a lower percentage. */
const orDeal = (general: Duty, deal: Duty | undefined): Duty =>
  deal && (general.perKg > 0 || general.percent >= deal.percent) ? deal : general;

/** T(p) in section 4: the duty-paid price divided by the landed price. */
export function dutyFactor({ percent, perKg, rule }: Duty, landed: number, price: number): number {
  const kilo = perKg / (landed * price);
  return 1 + (rule === "max" ? Math.max(percent, kilo) : percent + kilo);
}

/** A duty with only one part is the same under either rule. */
const sameDuty = (a: Duty, b: Duty) =>
  a.percent === b.percent && a.perKg === b.perKg && (a.rule === b.rule || a.percent === 0 || a.perKg === 0);

/** Section 7: people still buy at today's price, so the price at which they stop is at least this many times higher. */
const LEAST_CHOKE = 1.5;

/** The largest gap between supply and demand that counts as none, in logs. */
const TOLERANCE = 1e-10;

export function solve(base: Base, policy: Policy, params: Params): Solution {
  const { from, to, value, ids } = base;
  const { sigma, epsilon, eta } = params;
  const routes = value.length;
  const countries = ids.length;
  const landed = (r: number) => base.price[r]! * (1 + params.freight); // c_ij

  const dutyBefore = new Float64Array(routes);
  const sales = new Float64Array(countries);
  const spending = new Float64Array(countries); // E_j, but for the 1 + f that cancels out of the shares
  const buyers = new Uint16Array(countries); // open routes per exporter. Without one, its equation is dropped
  const changed: number[] = [];
  const perKilo: number[] = [];
  for (let r = 0; r < routes; r++) {
    dutyBefore[r] = dutyFactor(policy.before[r]!, landed(r), 1);
    sales[from[r]!]! += value[r]!;
    spending[to[r]!]! += value[r]! * dutyBefore[r]!;
    if (!policy.banned[r]) buyers[from[r]!]!++;
    if (!sameDuty(policy.after[r]!, policy.before[r]!)) changed.push(r);
    if (policy.after[r]!.perKg > 0) perKilo.push(r);
  }
  const share = new Float64Array(routes); // w_ij
  for (let r = 0; r < routes; r++) share[r] = (value[r]! * dutyBefore[r]!) / spending[to[r]!]!;

  const logPrice = new Float64Array(countries); // the unknowns, in logs as in section 6
  const price = new Float64Array(countries).fill(1); // p_hat_i
  const importPrice = new Float64Array(countries); // P_hat_j
  const pull = new Float64Array(countries); // P_hat_j ^ (sigma - epsilon)
  const demand = new Float64Array(countries);
  const gaps = new Float64Array(countries);
  const move = new Float64Array(countries);
  const dutyAfter = dutyBefore.slice();
  const closed = [...policy.banned];

  // P_hat_ij is the exporter's price times the change in duty, so any power of it is a part that belongs to the
  // exporter times a part that belongs to the route. The route's part only moves when the duty is per kilo. With
  // these worked out ahead, one step of the solver is two weighted sums over the routes.
  const inIndex = new Float64Array(routes); // w_ij * (Tnew / Tbase) ^ (1 - sigma)
  const inDemand = new Float64Array(routes); // X_ij * (Tnew / Tbase) ^ -sigma
  const added = new Float64Array(routes); // what a route adds to the index whatever its exporter's price
  const priceInIndex = new Float64Array(countries); // p_hat_i ^ (1 - sigma)

  /** C_ij in section 7: new clothes pay the percentage part of the old duty, but not the part per kilo. */
  const choke = (r: number) => Math.max(LEAST_CHOKE, (params.choke * (1 + policy.before[r]!.percent)) / dutyBefore[r]!);

  // When sigma is 1 the index averages logs instead of powers, and those products become sums.
  const geometric = Math.abs(sigma - 1) < 1e-9;
  const setRoute = (r: number) => {
    if (closed[r]) {
      inIndex[r] = 0;
      inDemand[r] = 0;
      added[r] = share[r]! * (geometric ? Math.log(choke(r)) : choke(r) ** (1 - sigma));
      return;
    }
    dutyAfter[r] = dutyFactor(policy.after[r]!, landed(r), price[from[r]!]!);
    const change = dutyAfter[r]! / dutyBefore[r]!;
    const effect = change === 1 ? 1 : change ** -sigma; // 1 for nearly every route, and powers are slow
    inIndex[r] = share[r]! * (geometric ? 1 : change * effect);
    inDemand[r] = value[r]! * effect;
    added[r] = geometric ? share[r]! * Math.log(change) : 0;
  };
  for (let r = 0; r < routes; r++) setRoute(r);

  /** Section 5 at the present prices. Returns the largest gap between demand and supply, in logs (section 6). */
  const trade = (): number => {
    for (let i = 0; i < countries; i++) {
      price[i] = Math.exp(logPrice[i]!);
      priceInIndex[i] = geometric ? logPrice[i]! : Math.exp((1 - sigma) * logPrice[i]!);
    }
    for (const r of perKilo) setRoute(r);

    importPrice.fill(0);
    for (let r = 0; r < routes; r++) importPrice[to[r]!]! += inIndex[r]! * priceInIndex[from[r]!]! + added[r]!;
    for (let j = 0; j < countries; j++) {
      importPrice[j] = geometric ? Math.exp(importPrice[j]!) : importPrice[j]! ** (1 / (1 - sigma));
      pull[j] = importPrice[j]! ** (sigma - epsilon);
    }
    demand.fill(0);
    for (let r = 0; r < routes; r++) demand[from[r]!]! += inDemand[r]! * pull[to[r]!]!;

    let largest = 0;
    for (let i = 0; i < countries; i++) {
      if (buyers[i] === 0) continue;
      const logDemand = Math.log(demand[i]! / sales[i]!) - sigma * logPrice[i]!;
      const logSupply = Math.log(policy.supply[i]!) + eta * logPrice[i]!;
      gaps[i] = logDemand - logSupply;
      largest = Math.max(largest, Math.abs(gaps[i]!));
    }
    return largest;
  };

  // The simple step of section 6 divides the gap by eta + sigma. That is the slope an exporter meets when it alone
  // gets dearer and buyers switch away from it. When every exporter gets dearer there is nobody to switch to, the
  // slope is only eta + epsilon, and the simple step creeps. Carrying over part of the last move suits both. This is
  // Polyak's heavy ball (1964), and `push` and `carry` are its best values for slopes between those two.
  const steep = Math.max(sigma, epsilon);
  const ratio = Math.sqrt((eta + Math.min(sigma, epsilon)) / (eta + steep));
  const push = 4 / (1 + ratio) ** 2;
  const carry = ((1 - ratio) / (1 + ratio)) ** 2;
  /** The part of each exporter's sales that hardly feels its price, because a duty per kilo does not move with it. */
  const unfelt = new Float64Array(countries);
  const fastStep = () => {
    unfelt.fill(0);
    for (const r of perKilo) {
      // Exact for the rule "sum". A little high for "max", which only makes the step shorter.
      const felt = (1 + policy.after[r]!.percent) / dutyAfter[r]!;
      unfelt[from[r]!]! += (1 - felt) * inDemand[r]! * pull[to[r]!]!;
    }
    for (let i = 0; i < countries; i++) {
      if (buyers[i] === 0) continue;
      const next = (push * gaps[i]!) / (eta + steep * (1 - unfelt[i]! / demand[i]!)) + carry * move[i]!;
      // No price moves by more than a factor of e at once: with a duty per kilo the slope can change along the way.
      move[i] = Math.max(-1, Math.min(1, next));
      logPrice[i]! += move[i]!;
    }
  };
  const simpleStep = () => {
    for (let i = 0; i < countries; i++) if (buyers[i]! > 0) logPrice[i]! += gaps[i]! / (eta + steep);
  };

  let steps = 0;
  let gap = 0;
  /** Moves prices until supply equals demand. The simple step takes over if the fast one ever fails. */
  const settle = () => {
    const start = logPrice.slice();
    for (const [step, most] of [[fastStep, 500], [simpleStep, 20_000]] as const) {
      logPrice.set(start);
      move.fill(0);
      for (let n = 0; n < most; n++, steps++) {
        gap = trade();
        if (gap < TOLERANCE) return;
        if (!Number.isFinite(gap)) break;
        step();
      }
    }
    throw new Error("The model found no prices at which supply meets demand, so it has no answer to give.");
  };

  // Section 7: a duty that lifts a price past the choke price is as good as a ban.
  const pricedOut = new Set<string>();
  for (;;) {
    settle();
    const shut = changed.filter((r) => !closed[r] && (price[from[r]!]! * dutyAfter[r]!) / dutyBefore[r]! > choke(r));
    if (shut.length === 0) break;
    for (const r of shut) {
      closed[r] = true;
      buyers[from[r]!]!--;
      setRoute(r);
      pricedOut.add(ids[to[r]!]!);
    }
  }

  const priceEffect = price.map((p) => p ** -sigma);
  return {
    // Having lost every buyer, an exporter is at the bottom of its supply curve, where the price is zero.
    exportPrice: price.map((p, i) => (buyers[i]! > 0 ? p : sales[i] === 0 ? 1 : 0)),
    importPrice: importPrice.map((p, j) => (spending[j] === 0 ? 1 : p)),
    quantity: value.map((x, r) => (inDemand[r]! / x) * priceEffect[from[r]!]! * pull[to[r]!]!),
    dutyBefore,
    dutyAfter,
    closed,
    pricedOut: [...pricedOut],
    steps,
    gap,
  };
}
