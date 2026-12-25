import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { rowsOf } from "../scripts/csv.ts";
import { buildBase, LAB_YEARS } from "../src/model/base.ts";
import { drawParams, drawRanges, generator, MIDDLE, rangeOf } from "../src/model/draws.ts";
import { members } from "../src/model/eu.ts";
import { countries, labDuties, loadBase, readFlows } from "../src/model/node.ts";
import { outcomeOf } from "../src/model/outcome.ts";
import { decode, describe as inWords, encode, validate } from "../src/model/scenario.ts";
import { policyFor, solve, type Policy } from "../src/model/solve.ts";
import type { Base, Change, Duty, Params, PresentDuty, Scenario, Solution, WorkerReply } from "../src/model/types.ts";
import { ban, BAN, duty, EXAMPLE, exportBan, GSIM, HEAVY, PER_KILO, percent, perKg, world } from "./fixtures.ts";
import { groupBy } from "../src/model/group.ts";

const lab = loadBase();
const run = (base: Base, changes: Change[], params: Params = MIDDLE) => {
  const policy = policyFor(base, { changes });
  const solution = solve(base, policy, params);
  const outcome = outcomeOf(base, policy, solution, params);
  return {
    policy,
    solution,
    outcome,
    importer: (id: string) => outcome.importers.find((c) => c.id === id)!,
    exporter: (id: string) => outcome.exporters.find((c) => c.id === id)!,
  };
};
const routes = (base: Base) => [...base.value.keys()];
const nameOf = (base: Base, side: "from" | "to", r: number) => base.ids[base[side][r]!]!;
const total = (list: Iterable<number>) => [...list].reduce((sum, x) => sum + x, 0);
/** Equal to the six decimals the document prints. */
const matches = (got: ArrayLike<number>, wanted: number[]) =>
  wanted.forEach((x, n) => expect(Math.abs(got[n]! - x), `number ${n + 1}`).toBeLessThan(1e-6));

describe("the starting trade", () => {
  const year = (y: number, value: number[], tonnes: number[]) => ({
    year: y,
    from: Uint8Array.from(value, (_, n) => n),
    to: Uint8Array.from(value, () => 3),
    value: Float32Array.from(value),
    tonnes: Float32Array.from(tonnes),
    estimated: new Uint8Array(value.length),
    unlisted: new Uint8Array(value.length),
  });

  it("is the average of the years, with a missing flow counted as zero", () => {
    const flows = [year(2001, [300, 60], [300, 60]), year(2002, [600], [150]), year(2003, [0], [0])];
    const base = buildBase(flows, ["AAA", "BBB", "CCC", "DDD"], {});
    expect([...base.value]).toEqual([300, 20]);
    expect([...base.tonnes]).toEqual([150, 20]);
    expect(base.years).toEqual([2001, 2002, 2003]);
  });

  it("keeps each price per kilo within a factor of 4 of what the importer normally pays", () => {
    const base = buildBase([year(2001, [100, 10, 10], [100, 1, 1000])], ["AAA", "BBB", "CCC", "DDD"], {});
    expect([...base.price]).toEqual([1, 4, 0.25]);
  });

  it("marks a duty nobody gave as not known, and counts it as zero", () => {
    const base = loadBase(undefined, { KEN: percent(0.25) });
    const at = (id: string) => [base.duties[base.ids.indexOf(id)], base.dutyKnown[base.ids.indexOf(id)]];
    expect(at("KEN")).toEqual([percent(0.25), true]);
    expect(at("CHL")).toEqual([percent(0), false]);
  });

  it("knows who was in the European Union", () => {
    expect([1995, 2003, 2004, 2007, 2013, 2020, 2021].map((y) => members(y).size)).toEqual([15, 15, 25, 27, 28, 28, 27]);
    expect(members(2020).has("GBR")).toBe(true);
    expect(members(2021).has("GBR")).toBe(false);
    for (const id of members(2013)) expect(lab.ids).toContain(id);
  });
});

describe("the worked examples of section 12", () => {
  it("changes nothing when nothing is changed", () => {
    const duties = { KEN: percent(0.4), CHL: perKg(0.7), DEU: { percent: 0.1, perKg: 0.5, rule: "max" } satisfies Duty };
    for (const base of [lab, loadBase(undefined, duties)]) {
      const { solution, outcome } = run(base, []);
      for (const hats of [solution.exportPrice, solution.importPrice, solution.quantity]) {
        for (const hat of hats) expect(hat).toBeCloseTo(1, 12);
      }
      expect(outcome.worldTonnes.after).toBeCloseTo(outcome.worldTonnes.before, 3);
    }
  });

  it.each([1, 1.4, 1.7, 3, 8])("with supply almost perfectly elastic, imports fall by the duty to the power -epsilon (sigma %d)", (sigma) => {
    for (const epsilon of [0.5, 1, 1.6]) {
      const params = { ...MIDDLE, sigma, epsilon, eta: 1e7, choke: 1000 };
      const { tonnes } = run(lab, [duty(["MWI"], percent(0.8))], params).importer("MWI");
      expect(tonnes.after / tonnes.before).toBeCloseTo(1.8 ** -epsilon, 6);
    }
  });

  describe("with the example that comes with GSIM", () => {
    const { base, params, before } = GSIM;
    const answerTo = (after: number[][]) => {
      const byRoute = (factors: number[][]) => routes(base).map((r) => percent(factors[base.from[r]!]![base.to[r]!]! - 1));
      const policy: Policy = { ...policyFor(base, { changes: [] }), before: byRoute(before), after: byRoute(after) };
      return solve(base, policy, params);
    };
    it("gives GSIM's published answer when the change is small, which is where a linear model is right", () => {
      const part = 1e-5;
      const { exportPrice } = answerTo(before.map((row, i) => row.map((t, j) => t + part * (GSIM.after[i]![j]! - t))));
      GSIM.published.forEach((change, i) => expect((exportPrice[i]! - 1) / part).toBeCloseTo(change, 5));
    });
    it("gives the numbers of MODEL.md for the whole change", () => {
      const { exportPrice, importPrice } = answerTo(GSIM.after);
      matches(exportPrice, GSIM.exportPrice);
      matches(importPrice, GSIM.importPrice);
    });
  });

  it("gets the ban right", () => {
    const { solution } = run(BAN.base, BAN.scenario.changes, EXAMPLE);
    matches(solution.exportPrice, BAN.exportPrice);
    matches(solution.importPrice, BAN.importPrice);
    const intoUSA = routes(BAN.base).filter((r) => nameOf(BAN.base, "to", r) === "USA");
    matches(intoUSA.map((r) => solution.quantity[r]!), Object.values(BAN.intoUSA));
  });

  it.each([["a duty per kilo", PER_KILO], ["a heavy duty per kilo that prices one seller out", HEAVY]])("gets %s right", (_, example) => {
    const { base } = example;
    const { solution } = run(base, example.scenario.changes, EXAMPLE);
    matches(solution.exportPrice, example.exportPrice);
    matches(solution.importPrice.slice(3), example.importPrice);
    const intoX = routes(base).filter((r) => nameOf(base, "to", r) === "X");
    matches(intoX.map((r) => solution.quantity[r]!), Object.values(example.intoX));
  });
});

describe("a world of one seller and one buyer, which a calculator can check", () => {
  // 500 tonnes leave the port for $1,000 thousand and cost $1,250 thousand once landed. When epsilon equals eta, buyer
  // and seller share a duty evenly: at 44%, one pays 1.2 times the old price and the other gets it divided by 1.2.
  const trade = { exporters: ["seller"], importers: ["buyer"], value: [[1000]], price: [[2]] };
  const numbers = (x: number): Params => ({ ...EXAMPLE, freight: 0.25, epsilon: x, eta: x });

  it.each([
    { x: 1, buyers: -1250 * Math.log(1.2) },
    { x: 2, buyers: -1250 * (1 - 1 / 1.2) },
  ])("splits a duty of 44% evenly when epsilon and eta are $x", ({ x, buyers }) => {
    const { importer, exporter } = run(world(trade), [duty(["buyer"], percent(0.44))], numbers(x));
    const tonnes = 500 / 1.2 ** x;
    const value = 1000 / 1.2 ** x / 1.2;
    expect(importer("buyer")).toMatchObject({
      tonnes: { before: 500, after: expect.closeTo(tonnes, 6) },
      value: { before: 1000, after: expect.closeTo(value, 6) },
      revenue: { before: 0, after: expect.closeTo(0.44 * 1.25 * value, 6) },
      borderPrice: expect.closeTo(1.2, 8),
      shopPrice: expect.closeTo(1.06, 8),
      buyers: expect.closeTo(buyers, 6),
      newClothes: expect.closeTo(0.45 * (500 - tonnes), 6),
    });
    expect(exporter("seller")).toMatchObject({
      price: expect.closeTo(1 / 1.2, 8),
      sellers: expect.closeTo((1000 * (1 / 1.2 ** (1 + x) - 1)) / (1 + x), 6),
    });
  });

  it("gives it all back when the duty is dropped", () => {
    const base = world({ ...trade, duties: { buyer: percent(0.44) } });
    const { importer, exporter } = run(base, [duty(["buyer"], percent(0))], numbers(1));
    expect(importer("buyer")).toMatchObject({
      tonnes: { after: expect.closeTo(600, 6) },
      revenue: { before: expect.closeTo(550, 6), after: 0 },
      buyers: expect.closeTo(1800 * Math.log(1.2), 6),
    });
    expect(exporter("seller").sellers).toBeCloseTo(220, 6);
  });

  it.each<[string, Duty, number, number]>([
    // The duty before, what it multiplied the price by, and how much dearer clothes can get before new ones win.
    ["nothing", percent(0), 1, 6.5],
    ["50%", percent(0.5), 1.5, 6.5],
    ["$2.50 per kg", perKg(2.5), 2, 3.25],
    ["50% or $5 per kg, whichever is higher", { percent: 0.5, perKg: 5, rule: "max" }, 3, 3.25],
    ["$25 per kg, which already makes them dearer than new ones", perKg(25), 11, 1.5],
  ])("lets buyers turn to new clothes at the right price when the duty was %s", (_, before, factor, limit) => {
    const base = world({ ...trade, duties: { buyer: before } });
    const under = (change: Change) => run(base, [change], numbers(1)).importer("buyer");
    expect(under(ban(["buyer"]))).toMatchObject({ tonnes: { after: 0 }, borderPrice: expect.closeTo(limit, 9) });
    // The buyer bears the square root of a change in duty, so this is the duty that brings the price to the limit.
    const share = limit ** 2 * factor - 1;
    expect(under(duty(["buyer"], percent(share * 0.99))).tonnes.after).toBeGreaterThan(0);
    expect(under(duty(["buyer"], percent(share * 1.01))).tonnes.after).toBe(0);
  });

  it("does not take the same duty in other words for a change", () => {
    // Used clothes are dearer than new ones here, so if this counted as a change, a price up by half would end the trade.
    const base = world({ ...trade, duties: { buyer: perKg(25) } });
    const inOtherWords = duty(["buyer"], { percent: 0, perKg: 25, rule: "max" });
    const scarcer: Change = { kind: "supply", exporters: ["seller"], factor: 0.05 };
    expect(run(base, [inOtherWords, scarcer], numbers(1)).outcome).toEqual(run(base, [scarcer], numbers(1)).outcome);
  });

  it("lowers the price when more is given away, and counts what the sellers have more or fewer of", () => {
    const given = (factor: number, x: number) => run(world(trade), [{ kind: "supply", exporters: ["seller"], factor }], numbers(x));
    const { importer, exporter } = given(1.21, 1);
    expect(importer("buyer").tonnes.after).toBeCloseTo(550, 6);
    // Buyers spend the same whatever the price, so sellers gain nothing from more clothes, and lose nothing from fewer.
    expect(exporter("seller")).toMatchObject({ price: expect.closeTo(1 / 1.1, 8), sellers: expect.closeTo(0, 6) });
    expect(given(0.81, 1).exporter("seller")).toMatchObject({ price: expect.closeTo(1 / 0.9, 8), sellers: expect.closeTo(0, 6) });
    // Where buyers care more about the price, fewer clothes are a loss: the price is up by a ninth, and a third less is sold.
    expect(given(0.6561, 2).exporter("seller")).toMatchObject({ price: expect.closeTo(1 / 0.9, 8), sellers: expect.closeTo((1000 * (0.9 - 1)) / 3, 6) });
    // Where they care less, it is a gain.
    expect(given(0.81, 0.5).exporter("seller")).toMatchObject({ price: expect.closeTo(1 / 0.81, 8), sellers: expect.closeTo((1000 * (1 / 0.9 - 1)) / 1.5, 6) });
  });
});

// Made-up policies on the real starting trade, picked to use every part of the model.
const duties: Record<string, Duty> = {
  UGA: { percent: 0.3, perKg: 0.6, rule: "max" }, CHL: percent(0.1), IND: perKg(0.3), POL: percent(0.12), DEU: percent(0.12),
};
const known = loadBase(undefined, duties);
const SCENARIOS: [string, Change[]][] = [
  ["a duty in one country", [duty(["KEN"], percent(0.5))]],
  ["a duty per kilo in three", [duty(["CHL", "UGA", "MOZ"], perKg(1.2))]],
  ["a duty on two origins, whichever is higher", [duty(["GHA"], { percent: 0.4, perKg: 0.9, rule: "max" }, ["GBR", "CHN"])]],
  ["a ban by the largest importer", [ban(["PAK"])]],
  ["a duty so high that it closes routes", [duty(["IND", "POL"], percent(9))]],
  ["a large exporter that stops", [exportBan(["USA"])]],
  ["more supply and a duty together", [{ kind: "supply", exporters: ["DEU", "KOR"], factor: 1.5 }, duty(["ARE"], percent(0.3))]],
];

describe.each(SCENARIOS)("the solution for %s", (_, changes) => {
  const { policy, solution, outcome } = run(known, changes);

  it("satisfies every equation of sections 4 to 6, worked out again from scratch", () => {
    expect(largestError(known, policy, MIDDLE, solution)).toBeLessThan(1e-9);
    expect(solution.steps, "steps, which 400 draws have to repeat while someone waits").toBeLessThan(50);
  });

  it("does so for unusual numbers too", () => {
    // The last one is so far out that for some of these policies only the simple step of section 6 gets there.
    for (const odd of [
      { sigma: 1, epsilon: 1 }, { sigma: 1.2, epsilon: 2 }, { eta: 0.05, sigma: 4 }, { eta: 2 },
      { sigma: 20, epsilon: 0.05, eta: 0.05 },
    ]) {
      const params = { ...MIDDLE, ...odd };
      expect(largestError(known, policy, params, solve(known, policy, params)), JSON.stringify(odd)).toBeLessThan(1e-9);
    }
  });

  it("adds up: the world is the sum of its importers, of its exporters and of its routes", () => {
    for (const when of ["before", "after"] as const) {
      const world = outcome.worldTonnes[when];
      expect(total(outcome.importers.map((c) => c.tonnes[when])) / world).toBeCloseTo(1, 10);
      expect(total(outcome.exporters.map((c) => c.tonnes[when])) / world).toBeCloseTo(1, 10);
      expect(total(outcome.routes.map((r) => r.tonnes[when])) / world).toBeCloseTo(1, 10);
      expect(total(outcome.importers.map((c) => c.value[when])) / outcome.worldValue[when]).toBeCloseTo(1, 10);
    }
    expect(outcome.worldTonnes.before).toBeCloseTo(total([2021, 2022, 2023].flatMap((y) => [...readFlows(y).tonnes])) / 3, 0);
  });

  it("lets nothing through a closed route", () => {
    solution.closed.forEach((shut, r) => {
      expect(outcome.routes[r]!.tonnes.after === 0).toBe(shut);
    });
  });
});

/** The largest error in any equation, in logs. Written from the document, without a look at how the solver does it. */
function largestError(base: Base, { before, after, supply }: Policy, params: Params, s: Solution): number {
  const { sigma, epsilon, choke, freight } = params;
  const T = (d: Duty, r: number, p: number) => {
    const kilo = d.perKg / (base.price[r]! * (1 + freight) * p);
    return d.rule === "sum" ? 1 + d.percent + kilo : 1 + Math.max(d.percent, kilo);
  };
  const rows = routes(base).map((r) => {
    const i = base.from[r]!;
    const spent = base.value[r]! * T(before[r]!, r, 1);
    const newClothes = Math.max(1.5, (choke * (1 + before[r]!.percent)) / T(before[r]!, r, 1));
    const paid = s.closed[r] ? newClothes : (s.exportPrice[i]! * T(after[r]!, r, s.exportPrice[i]!)) / T(before[r]!, r, 1);
    return { r, i, j: base.to[r]!, spent, paid, x: base.value[r]!, tooDear: after[r] !== before[r] && paid > newClothes };
  });
  if (rows.some((row) => row.tooDear)) return Infinity; // section 7 should have closed that route
  const errors: number[] = [];
  for (const [j, list] of groupBy(rows, (row) => row.j)) {
    const spending = total(list.map((row) => row.spent));
    const index =
      sigma === 1
        ? Math.exp(total(list.map((row) => (row.spent / spending) * Math.log(row.paid))))
        : total(list.map((row) => (row.spent / spending) * row.paid ** (1 - sigma))) ** (1 / (1 - sigma));
    errors.push(Math.log(index / s.importPrice[j]!));
    for (const row of list) {
      if (!s.closed[row.r]) errors.push(Math.log((row.paid ** -sigma * index ** (sigma - epsilon)) / s.quantity[row.r]!));
    }
  }
  for (const [i, list] of groupBy(rows, (row) => row.i)) {
    const demand = total(list.map((row) => row.x * s.quantity[row.r]!)) / total(list.map((row) => row.x));
    if (demand > 0) errors.push(Math.log(demand / (supply[i]! * s.exportPrice[i]! ** params.eta)));
  }
  return Math.max(...errors.map(Math.abs));
}

describe("what a policy does", () => {
  // Germany's duty spares the rest of the European Union. Its total can rise again as buyers move there, so what
  // is counted is what comes in from the countries that do pay.
  it.each(["KEN", "PAK", "FJI", "DEU"])("%s never imports more from the countries it taxes when it taxes them more", (id) => {
    const taxed = routes(lab).filter((r) => nameOf(lab, "to", r) === id && !lab.free[r]);
    for (const rate of [percent, perKg]) {
      const imports = [0, 0.05, 0.2, 0.5, 1, 2, 4, 8, 20, 90].map((x) => {
        const { outcome } = run(lab, [duty([id], rate(x))]);
        return total(taxed.map((r) => outcome.routes[r]!.tonnes.after));
      });
      imports.slice(1).forEach((tonnes, n) => expect(tonnes).toBeLessThanOrEqual(imports[n]!));
      expect(imports.at(-1)!).toBeLessThan(imports[0]! / 100);
    }
  });

  it("raises the price at the border by less than the duty, and in the shops by less still", () => {
    const { borderPrice, shopPrice } = run(lab, [duty(["PAK"], percent(0.4))]).importer("PAK");
    expect(borderPrice).toBeGreaterThan(1.2);
    expect(borderPrice).toBeLessThan(1.4);
    expect(shopPrice - 1).toBeCloseTo(0.3 * (borderPrice - 1), 12);
  });

  it("sends the clothes elsewhere, and leaves some unshipped", () => {
    const { outcome, importer } = run(lab, [ban(["PAK"])]);
    // It gets cheaper for everyone else, so together they buy more. One that moves to dearer clothes can still end up with
    // fewer kilos: section 11 of docs/MODEL.md.
    const others = outcome.importers.filter((c) => c.id !== "PAK" && c.tonnes.before > 0);
    for (const c of others) expect(c.borderPrice, c.id).toBeLessThan(1);
    const together = (when: "before" | "after") => others.reduce((sum, c) => sum + c.tonnes[when], 0);
    expect(together("after")).toBeGreaterThan(together("before"));
    expect(outcome.worldTonnes.after).toBeLessThan(outcome.worldTonnes.before);
    expect(outcome.worldTonnes.after).toBeGreaterThan(outcome.worldTonnes.before - importer("PAK").tonnes.before);
  });

  it("counts what was last said of the importer's rules on each route, and an exporter's ban whatever the importer does", () => {
    const into = (changes: Change[], from: string) => {
      const { solution } = run(lab, changes);
      const r = routes(lab).find((r) => nameOf(lab, "from", r) === from && nameOf(lab, "to", r) === "KEN")!;
      return solution.closed[r] ? "closed" : +(solution.dutyAfter[r]! - 1).toFixed(9);
    };
    const all = duty(["KEN"], percent(0.5));
    const some = duty(["KEN"], percent(0.1), ["USA"]);
    expect(["USA", "GBR"].map((id) => into([all, some], id))).toEqual([0.1, 0.5]);
    expect(["USA", "GBR"].map((id) => into([some, all], id))).toEqual([0.5, 0.5]);
    expect(["USA", "GBR"].map((id) => into([ban(["KEN"]), some], id))).toEqual([0.1, "closed"]);
    for (const changes of [[all, exportBan(["USA"])], [exportBan(["USA"]), all]]) {
      expect(["USA", "GBR"].map((id) => into(changes, id))).toEqual(["closed", 0.5]);
    }
    const asNow: Change = { kind: "today", importers: ["KEN"] };
    const now = ["USA", "GBR"].map((id) => into([asNow], id));
    expect(now).toEqual(["USA", "GBR"].map((id) => +(run(lab, []).solution.dutyBefore[routes(lab).find((r) => nameOf(lab, "from", r) === id && nameOf(lab, "to", r) === "KEN")!]! - 1).toFixed(9)));
    for (const before of [all, some, ban(["KEN"])]) expect(["USA", "GBR"].map((id) => into([before, asNow], id))).toEqual(now);
    expect(["USA", "GBR"].map((id) => into([exportBan(["USA"]), asNow], id))).toEqual(["closed", now[1]]);
    expect(["USA", "GBR"].map((id) => into([asNow, some], id))).toEqual([0.1, now[1]]);
    const supply = (factor: number): Change => ({ kind: "supply", exporters: ["USA"], factor });
    expect(run(lab, [supply(3), supply(1.2)]).outcome).toEqual(run(lab, [supply(1.2)]).outcome);
  });

  it("lets a trade deal hold when only the general duty changes", () => {
    const base = loadBase(undefined, { GTM: { ...percent(0.15), deals: { USA: 0, CAN: 0.05 } } });
    const pays = (...changes: Change[]) => {
      const { solution } = run(base, changes);
      return ["USA", "CAN", "CHN"].map((id) => {
        const r = routes(base).find((r) => nameOf(base, "from", r) === id && nameOf(base, "to", r) === "GTM")!;
        return solution.closed[r] ? "closed" : +(solution.dutyAfter[r]! - 1).toFixed(9);
      });
    };
    const general = (rate: Duty) => duty(["GTM"], rate, "general");
    expect(pays(ban(["ISL"]))).toEqual([0, 0.05, 0.15]);
    expect(pays(general(percent(0.15)))).toEqual([0, 0.05, 0.15]);
    expect(pays(general(percent(0.4)))).toEqual([0, 0.05, 0.4]);
    expect(pays(general(percent(0.02)))).toEqual([0, 0.02, 0.02]);
    expect(pays(general({ percent: 0.02, perKg: 1, rule: "max" })).slice(0, 2)).toEqual([0, 0.05]);
    expect(pays(duty(["GTM"], percent(0.4)))).toEqual([0.4, 0.4, 0.4]);
    expect(pays(ban(["GTM"]), general(percent(0.4)))).toEqual([0, 0.05, 0.4]);
    // Naming today's general duty again changes nothing at all.
    for (const { tonnes } of run(base, [general(percent(0.15))]).outcome.importers) {
      expect(Math.abs(tonnes.after - tonnes.before)).toBeLessThanOrEqual(1e-9 * tonnes.before);
    }
  });

  it("puts no duty and no ban between members of the European Union", () => {
    const union = members(2023);
    const inside = (r: number) => union.has(nameOf(known, "from", r)) && union.has(nameOf(known, "to", r));
    for (const changes of [[duty(["DEU"], percent(9))], [ban(["DEU"])], [exportBan(["DEU"])]]) {
      const { solution } = run(known, changes);
      const touched = routes(known).filter((r) => [nameOf(known, "from", r), nameOf(known, "to", r)].includes("DEU"));
      for (const r of touched.filter(inside)) {
        expect([solution.dutyBefore[r], solution.dutyAfter[r], solution.closed[r]]).toEqual([1, 1, false]);
      }
      expect(touched.some((r) => solution.closed[r])).toBe(true);
    }
  });

  it("counts the United Kingdom as a member up to 2020", () => {
    const fromBritain = (years: number[]) => {
      const base = loadBase(years);
      const { solution } = run(base, [ban(["DEU"])]);
      return solution.closed[routes(base).find((r) => nameOf(base, "from", r) === "GBR" && nameOf(base, "to", r) === "DEU")!];
    };
    expect(fromBritain([2018, 2019, 2020])).toBe(false);
    expect(fromBritain([2019, 2020, 2021])).toBe(true);
  });

  it("hits cheap bales harder with a duty per kilo, and leaves a percentage even-handed", () => {
    const base = world({
      exporters: ["cheap", "middling", "dear"], importers: ["X", "Y"],
      value: [[50, 50], [50, 50], [50, 50]], price: [[0.5, 0.5], [1, 1], [2, 2]],
    });
    const intoX = (rate: Duty) => {
      const { solution } = run(base, [duty(["X"], rate)], EXAMPLE);
      return routes(base).filter((r) => nameOf(base, "to", r) === "X").map((r) => solution.quantity[r]!);
    };
    const [cheap, middling, dear] = intoX(perKg(0.5)) as [number, number, number];
    expect(cheap).toBeLessThan(middling);
    expect(middling).toBeLessThan(dear);
    const even = intoX(percent(0.5));
    for (const x of even) expect(x).toBeCloseTo(even[0]!, 9);
  });

  it("closes the border when a duty is as good as a ban, and says whose", () => {
    const { solution, outcome, importer } = run(lab, [duty(["KEN"], percent(20))]);
    expect(outcome.pricedOut).toEqual(["KEN"]);
    expect(importer("KEN")).toMatchObject({ tonnes: { after: 0 }, value: { after: 0 }, revenue: { after: 0 } });
    expect(importer("KEN").borderPrice).toBeCloseTo(MIDDLE.choke, 9);
    expect(solution.closed.filter(Boolean).length).toBe(routes(lab).filter((r) => nameOf(lab, "to", r) === "KEN").length);
    expect(run(lab, [ban(["KEN"])]).outcome.pricedOut).toEqual([]);
  });

  it("costs an exporter that may not sell to anyone everything it earned above its costs", () => {
    const { exporter } = run(lab, [exportBan(["CAN"])]);
    const { tonnes, value, price, sellers } = exporter("CAN");
    expect([tonnes.after, value.after, price]).toEqual([0, 0, 0]);
    expect(sellers).toBeCloseTo(-value.before / (1 + MIDDLE.eta), 6);
  });

  it("costs the world more than a duty raises, and next to nothing when the duty is tiny", () => {
    // Without freight, the only thing between buyers and sellers is the duty, so the three sums can be added.
    const loss = (rate: number) => {
      const { outcome } = run(lab, [duty(["PAK", "KEN", "CHL"], percent(rate))], { ...MIDDLE, freight: 0 });
      const revenue = total(outcome.importers.map((c) => c.revenue.after - c.revenue.before));
      const gains = total(outcome.importers.map((c) => c.buyers)) + total(outcome.exporters.map((c) => c.sellers));
      return -(gains + revenue) / revenue;
    };
    expect(loss(0.01)).toBeGreaterThan(0);
    expect(loss(0.01)).toBeLessThan(0.01);
    expect(loss(1)).toBeGreaterThan(0.1);
  });

  it("never gives an answer that does not clear", () => {
    expect(() => run(lab, [duty(["KEN"], percent(NaN))])).toThrow(/no answer/);
    expect(() => run(lab, [duty(["KEN"], percent(0.5))], { ...MIDDLE, eta: NaN })).toThrow(/no answer/);
    expect(() => run(lab, [duty(["XXX"], percent(0.5))])).toThrow(/XXX/);
  });
});

describe("the range", () => {
  const policy = policyFor(lab, { changes: [duty(["KEN"], percent(0.5))] });

  it("is the same every time for the same seed", () => {
    const first = drawRanges(lab, policy, 40);
    expect(drawRanges(lab, policy, 40)).toEqual(first);
    expect(drawRanges(lab, policy, 40, 7)).not.toEqual(first);
  });

  it("holds the headline", () => {
    const { importer } = run(lab, [duty(["KEN"], percent(0.5))]);
    const range = drawRanges(lab, policy, 100).importers.find((c) => c.id === "KEN")!;
    const headline = importer("KEN");
    for (const [{ low, high }, middle] of [
      [range.tonnes, headline.tonnes.after], [range.revenue, headline.revenue.after],
      [range.borderPrice, headline.borderPrice], [range.buyers, headline.buyers], [range.newClothes, headline.newClothes],
    ] as const) {
      expect(low).toBeLessThan(middle);
      expect(high).toBeGreaterThan(middle);
    }
  });

  it("has everything between 26% and 35% in it for the price in shops, whether the price at the border goes up or down", () => {
    for (const [change, sign] of [[0.8, 1], [0, -1]] as const) {
      const { importers } = drawRanges(lab, policyFor(lab, { changes: [duty(["KEN"], percent(change))] }), 100);
      const { borderPrice, shopPrice } = importers.find((c) => c.id === "KEN")!;
      expect([Math.sign(borderPrice.low - 1), Math.sign(borderPrice.high - 1)]).toEqual([sign, sign]);
      const [less, more] = sign > 0 ? [0.26, 0.35] : [0.35, 0.26];
      expect(shopPrice.low).toBeCloseTo(1 + less * (borderPrice.low - 1), 12);
      expect(shopPrice.high).toBeCloseTo(1 + more * (borderPrice.high - 1), 12);
    }
  });

  it("keeps the trade at the old prices, which is what it balances", () => {
    const { outcome } = run(lab, [duty(["KEN"], percent(0.5))]);
    const { buys, ships } = outcome.atOldPrices;
    for (const c of outcome.exporters) {
      expect(ships[c.id]!.before).toBeCloseTo(c.value.before, 6);
      expect(ships[c.id]!.after / (c.value.after / c.price)).toBeCloseTo(1, 9);
    }
    const all = (side: typeof buys, when: "before" | "after") => total(Object.values(side).map((p) => p[when]));
    for (const when of ["before", "after"] as const) expect(all(buys, when) / all(ships, when)).toBeCloseTo(1, 12);
    expect(buys.KEN!.after).toBeLessThan(buys.KEN!.before);
  });

  it("adds all sellers up within each draw", () => {
    const { exporters, worldSellers } = drawRanges(lab, policy, 100);
    const middle = total(run(lab, [duty(["KEN"], percent(0.5))]).outcome.exporters.map((c) => c.sellers));
    expect(worldSellers.low).toBeLessThan(middle);
    expect(worldSellers.high).toBeGreaterThan(middle);
    // Not every seller has its worst draw at once, so the sum of their own ranges would be too wide.
    expect(worldSellers.low).toBeGreaterThan(total(exporters.map((c) => c.sellers.low)));
    expect(worldSellers.high).toBeLessThan(total(exporters.map((c) => c.sellers.high)));
  });

  it("comes from the numbers in section 9", () => {
    const random = generator(3);
    const draws = Array.from({ length: 20_000 }, () => drawParams(random));
    const of = (name: keyof Params) => rangeOf(draws.map((d) => d[name]));
    for (const d of draws) expect(d.sigma >= 1.05 && d.epsilon <= d.sigma).toBe(true);
    // The document quotes these two after trimming.
    expect(of("sigma").low).toBeCloseTo(1.2, 1);
    expect(of("sigma").high).toBeCloseTo(2.7, 1);
    expect(of("epsilon").low).toBeCloseTo(0.5, 1);
    expect(of("epsilon").high).toBeCloseTo(1.6, 1);
    expect(of("eta").low).toBeCloseTo(0.1, 1);
    expect(of("eta").high).toBeCloseTo(1.5, 0);
    expect(of("choke").low).toBeCloseTo(4.4, 0);
    expect(of("choke").high).toBeCloseTo(9.8, 0);
    expect(of("freight").low).toBeCloseTo(0.035, 2);
    expect(of("freight").high).toBeCloseTo(0.29, 2);
    expect(of("newPerUsed").low).toBeCloseTo(0.35, 2);
    expect(of("newPerUsed").high).toBeCloseTo(0.63, 2);
  });

  it("finds percentiles between two results", () => {
    expect(rangeOf([5, 3, 1, 2, 4])).toEqual({ low: 1.2, high: 4.8 });
    expect(rangeOf([7])).toEqual({ low: 7, high: 7 });
    expect(() => drawRanges(lab, policy, 0)).toThrow(/at least one/);
  });
});

describe("scenarios as text", () => {
  const { ids } = lab;
  const examples: [string, Scenario][] = [
    ["KEN.duty.35p-2.5kg.max", { changes: [duty(["KEN"], { percent: 0.35, perKg: 2.5, rule: "max" })] }],
    ["KEN-UGA.duty.12.345p-0kg.sum.USA-GBR", { changes: [duty(["KEN", "UGA"], percent(0.12345), ["USA", "GBR"])] }],
    ["GTM.duty.20p-0kg.sum.general", { changes: [duty(["GTM"], percent(0.2), "general")] }],
    ["KEN-RWA.today", { changes: [{ kind: "today", importers: ["KEN", "RWA"] }] }],
    ["PAK.ban", { changes: [ban(["PAK"])] }],
    ["PAK.ban.CHN_CHN.duty.7p-0kg.sum", { changes: [ban(["PAK"], ["CHN"]), duty(["CHN"], percent(0.07))] }],
    ["USA.exportBan_S19.exportBan.KEN", { changes: [exportBan(["USA"]), exportBan(["S19"], ["KEN"])] }],
    ["USA.supply.1.2x", { changes: [{ kind: "supply", exporters: ["USA"], factor: 1.2 }] }],
  ];

  it.each(examples)("%s means what it says, both ways", (code, scenario) => {
    expect(encode(scenario)).toBe(code);
    expect(decode(code, ids)).toEqual(scenario);
    expect(encodeURIComponent(code)).toBe(code);
  });

  it("counts a country once, however often a link names it", () => {
    expect(decode("KEN-UGA-KEN.ban.USA-USA", ids)).toEqual({ changes: [ban(["KEN", "UGA"], ["USA"])] });
  });

  it("brings any scenario back unchanged", () => {
    const random = generator(11);
    const some = () => [...new Set(Array.from({ length: 1 + Math.floor(random() * 5) }, () => ids[Math.floor(random() * ids.length)]!))];
    const number = (most: number) => Number((random() ** 4 * most).toFixed(random() < 0.5 ? 2 : 8));
    for (let n = 0; n < 500; n++) {
      const rate: Duty = { percent: number(100), perKg: Number(number(1000).toFixed(6)), rule: random() < 0.5 ? "sum" : "max" };
      const partners = random() < 0.5 ? some() : "all";
      const changes = [
        duty(some(), rate, partners), ban(some(), partners), exportBan(some(), partners),
        { kind: "supply" as const, exporters: some(), factor: Number((0.01 + number(99)).toFixed(6)) },
      ].filter(() => random() < 0.6);
      if (changes.length > 0) expect(decode(encode({ changes }), ids)).toEqual({ changes });
    }
  });

  it.each([
    "", " ", "KEN", "KEN.", "KEN.duty", "KEN.duty.50p", "KEN.duty.50p-0kg", "KEN.duty.50p-0kg.both", "KEN.duty.-5p-0kg.sum",
    "KEN.duty.NaNp-0kg.sum", "KEN.duty.1e3p-0kg.sum", "KEN.duty.Infinityp-0kg.sum", "KEN.duty.99999p-0kg.sum", "KEN.duty.5p-9999kg.sum",
    "KEN.duty.٥p-0kg.sum", "ken.ban", "KEN.ban.general", "KEN.ban.", "KEN-.ban", "KEN.ban.all", "KEN.ban\n", "KEN.ban_", "_KEN.ban", "KEN.ban__KEN.ban",
    "XXX.ban", "KEN.ban.XXX", "USA.supply.0x", "USA.supply.-1x", "USA.supply.1.2", "__proto__.ban", "constructor", "KEN.ban%5F",
    "KEN.today.USA", "KEN.today.general", ".today", "XXX.today",
    "<script>alert(1)</script>", "KEN.ban<img src=x onerror=alert(1)>", "'; DROP TABLE flows; --", "KEN.ban ".repeat(5000), "\u0000",
  ])("refuses the damaged code %j", (code) => {
    expect(() => decode(code, ids)).toThrow(/damaged|no country|must be|Supply can/);
  });

  it.each<[string, Change[], RegExp]>([
    ["nothing to do", [], /Nothing is changed/],
    ["no importer", [ban([])], /at least one importing/],
    ["nobody who keeps today's rules", [{ kind: "today", importers: [] }], /at least one importing/],
    ["no exporter", [duty(["KEN"], percent(0.1), [])], /at least one exporting/],
    ["a country that does not exist", [ban(["KEN", "Atlantis"])], /"Atlantis"/],
    ["a negative duty", [duty(["KEN"], percent(-0.1))], /0% to 10,000%/],
    ["a duty that is not a number", [duty(["KEN"], percent(NaN))], /0% to 10,000%/],
    ["a negative duty per kilo", [duty(["KEN"], perKg(-1))], /\$0 to \$1,000/],
    ["an endless duty per kilo", [duty(["KEN"], perKg(Infinity))], /\$0 to \$1,000/],
    ["no supply at all", [{ kind: "supply", exporters: ["USA"], factor: 0 }], /ban them/],
  ])("explains what is wrong with %s", (_, changes, message) => {
    expect(() => validate({ changes }, ids)).toThrow(message);
  });

  it("says a scenario in one sentence", () => {
    const name = (id: string) => countries.find((c) => c.id === id)!.name;
    const say = (...changes: Change[]) => inWords({ changes }, name);
    expect(say(duty(["KEN"], percent(0.5)))).toBe("Kenya charges 50% on used clothes from every country.");
    expect(say(duty(["KEN", "UGA"], { percent: 0.35, perKg: 0.4, rule: "max" }, ["USA"]))).toBe(
      "Kenya and Uganda charge 35% or $0.40 per kg, whichever is higher, on used clothes from the United States.",
    );
    expect(say(duty(["GTM"], percent(0.2), "general"))).toBe("Guatemala charges 20% on used clothes from every country without a trade deal.");
    expect(say(ban(["PHL"], ["CHN", "JPN", "KOR"]))).toBe("The Philippines bans used clothes from China, Japan and South Korea.");
    expect(say(exportBan(["USA"]), { kind: "supply", exporters: ["DEU"], factor: 0.8 })).toBe(
      "The United States stops selling used clothes to every country, and Germany gives away 20% fewer used clothes.",
    );
    expect(say({ kind: "today", importers: ["KEN", "RWA"] })).toBe("Kenya and Rwanda keep the rules on used clothes as they were.");
    expect(say(ban(["AUT", "BEL", "DEU", "FRA", "ITA", "ESP"]))).toBe(
      "Austria, Belgium, Germany and 3 more countries ban used clothes from every country.",
    );
  });
});

describe("grouping", () => {
  it("does what the browser's own function does", () => {
    const list = [5, 2, 8, 3, 2, 9, 1];
    const ways: ((n: number) => unknown)[] = [(n) => n % 3, (n) => (n > 4 ? "large" : undefined), (n) => n];
    for (const by of ways) {
      const own = (Map as unknown as { groupBy: typeof groupBy }).groupBy(list, by);
      expect([...groupBy(list, by)]).toEqual([...own]);
    }
    expect(groupBy([], String).size).toBe(0);
  });
});

describe("the web worker", () => {
  it("answers with the headline, then progress, then ranges, and drops old work", async () => {
    const replies: WorkerReply[] = [];
    let heard = () => {};
    const scope: { postMessage(m: WorkerReply): void; onmessage?: (event: { data: unknown }) => void } = {
      postMessage: (m) => {
        replies.push(m);
        heard();
      },
    };
    vi.stubGlobal("self", scope);
    const file = (url: URL) => new URL(`../public${url.pathname}`, import.meta.url);
    const versions = new Set<string>();
    vi.stubGlobal("fetch", async (url: URL) => {
      versions.add(url.search);
      return new Response(readFileSync(file(url)));
    });
    await import("../src/model/worker.ts");
    const tell = (data: unknown) => scope.onmessage!({ data });
    const until = (wanted: (m: WorkerReply) => boolean) =>
      new Promise<void>((resolve) => {
        heard = () => {
          if (replies.some(wanted)) resolve();
        };
        heard();
      });
    const kinds = (id: number) => [...new Set(replies.filter((m) => m.id === id).map((m) => m.kind))];

    tell({ id: 1, scenario: { changes: [ban(["PAK"])] }, draws: 5 });
    await until((m) => m.kind === "error");

    tell({ kind: "start", address: "https://example.test/data/?v=7c1", duties });
    tell({ id: 2, scenario: { changes: [ban(["PAK"])] }, draws: 100_000 }); // overtaken while the data load
    tell({ id: 3, scenario: { changes: [ban(["PAK"])] }, draws: 100_000 }); // overtaken while it draws
    await until((m) => m.id === 3 && m.kind === "progress");
    tell({ id: 4, scenario: { changes: [duty(["KEN"], percent(0.5))] }, draws: 200 });
    await until((m) => m.id === 4 && m.kind === "ranges");
    expect([...versions]).toEqual(["?v=7c1"]); // on every file, or a browser could mix old ones with new ones
    expect([2, 3, 4].map(kinds)).toEqual([[], ["outcome", "progress"], ["outcome", "progress", "ranges"]]);
    const { outcome } = replies.find((m) => m.id === 4 && m.kind === "outcome") as Extract<WorkerReply, { kind: "outcome" }>;
    expect(outcome).toEqual(run(known, [duty(["KEN"], percent(0.5))]).outcome);

    const kenya = (id: number) => {
      const { ranges } = replies.find((m) => m.id === id && m.kind === "ranges") as Extract<WorkerReply, { kind: "ranges" }>;
      const { outcome } = replies.find((m) => m.id === id && m.kind === "outcome") as Extract<WorkerReply, { kind: "outcome" }>;
      const { low, high } = ranges.importers.find((c) => c.id === "KEN")!.tonnes;
      return { after: outcome.importers.find((c) => c.id === "KEN")!.tonnes.after, wide: high / low };
    };
    tell({ id: 6, scenario: { changes: [duty(["KEN"], percent(0.5))] }, draws: 200, epsilon: 1.6 });
    await until((m) => m.id === 6 && m.kind === "ranges");
    expect(kenya(6).after).toBeLessThan(kenya(4).after); // buyers who walk away faster
    expect(kenya(6).wide).toBeLessThan(kenya(4).wide); // and one doubt fewer

    tell({ id: 5, scenario: { changes: [ban(["Atlantis"])] }, draws: 5 });
    await until((m) => m.id === 5);
    expect(replies.at(-1)).toMatchObject({ kind: "error", message: expect.stringContaining("Atlantis") });
    vi.unstubAllGlobals();
  }, 60_000);
});

describe("the command line", () => {
  const sim = (...args: string[]) =>
    spawnSync(process.execPath, ["src/model/cli.ts", ...args], { encoding: "utf8", maxBuffer: 2 ** 25 });

  it("prints a table, or everything for another program", () => {
    const table = sim("--country", "KEN", "--duty", "50%").stdout;
    expect(table).toMatch(/^Kenya charges 50% on used clothes from every country without a trade deal\./);
    expect(table).toMatch(/Duty in 2023: 35% or \$0\.20 per kg, whichever is higher\. 4 countries have a trade deal/);
    const tonnes = lab.tonnes.reduce((sum, t, r) => sum + (lab.ids[lab.to[r]!] === "KEN" ? t : 0), 0);
    expect(table).toMatch(new RegExp(`Imports, tonnes +${Math.round(tonnes).toLocaleString("en-US")} `));
    const everyone = sim("--country", "DJI", "--duty", "50%", "--from", "all").stdout;
    expect(everyone).toMatch(/^Djibouti charges 50% on used clothes from every country\./);
    expect(everyone).toMatch(/Duty: not known, so it counts as zero\.$/m);
    const policy = ["--country", "ken", "--duty", "35%|0.9/kg", "--from", "usa, gbr", "--now", "10%"];
    const json = JSON.parse(sim(...policy, "--years", "2019-2021", "--json").stdout);
    expect(json.code).toBe("KEN.duty.35p-0.9kg.max.USA-GBR");
    expect(json.years).toEqual([2019, 2020, 2021]);
    expect(json.outcome.importers.find((c: { id: string }) => c.id === "KEN").revenue.before).toBeGreaterThan(0);
  }, 60_000);

  it("starts from the same tariffs when somebody writes out the lab's own years", () => {
    const [plain, spelled] = [[], ["--years", "2021-2023"]].map((years) => sim("--country", "KEN,ken", "--duty", "2.5/kg", ...years).stdout);
    expect(spelled).toBe(plain);
    expect(plain!.match(/^Kenya +before/gm)).toHaveLength(1);
    // Other years don't get today's tariff.
    expect(sim("--country", "KEN", "--duty", "2.5/kg", "--years", "2018-2020").stdout).toMatch(/^Duty: not known, so it counts as zero\.$/m);
  }, 60_000);

  it("puts the change beside each number, and gives another program the same notes", () => {
    const args = ["--country", "KEN", "--duty", "2.5/kg"];
    const { notes, outcome } = JSON.parse(sim(...args, "--json").stdout);
    const table = sim(...args).stdout;
    expect(table.startsWith(`${notes.join("\n")}\n\n`)).toBe(true);
    const { tonnes } = outcome.importers.find((c: { id: string }) => c.id === "KEN");
    const change = `${(100 * (tonnes.after / tonnes.before - 1)).toFixed(1)}%`;
    expect(change).toMatch(/^-\d/);
    expect(table).toMatch(new RegExp(`^Imports, tonnes .* ${change}$`, "m"));
    expect(table).toMatch(/^Duty collected.* \+\d+\.\d%$/m); // more money comes in, and it has a plus
  }, 60_000);

  it("warns when an answer rests on records with holes", () => {
    const [rwanda, russia, kenya] = ["RWA", "RUS", "KEN"].map((id) => sim("--country", id, "--duty", "35%").stdout);
    expect(rwanda).toMatch(/^Don't trust the answer for Rwanda\. By Rwanda's own records, 66% of the used clothes it brought in from 2021 to 2023 went on to DR Congo/m);
    expect(rwanda).toMatch(/^The report that Rwanda sent for 2023 came too late for these records, so they have only what its partners wrote down\.$/m);
    expect(russia).toMatch(/^World trade records have no report from Russia itself for 2022 to 2024, only what its partners reported, so some trade may be missing\.$/m);
    expect(kenya).not.toMatch(/Don't trust|no report/);
  }, 60_000);

  it("explains a mistake", () => {
    for (const [args, message] of [
      [["--country", "KEN", "--duty", "lots"], /not a duty/], [["--country", "XXX", "--ban"], /XXX/],
      [["--country", "KEN", "--ban", "--years", "1900-1902"], /1995 to 2024/],
      [["--country", "CHL", "--ban", "--now", "1.2.3%"], /must be a number/],
      [["--country", "CHL", "--ban", "--now", "99999999%"], /must be a number/],
    ] as const) {
      const { status, stderr } = sim(...args);
      expect(status).toBe(1);
      expect(stderr).toMatch(message);
    }
  }, 60_000);

  it("says so when all or part of the policy can do nothing", () => {
    const [partly, whollyEuropean, noTrade] = [
      sim("--country", "DEU", "--duty", "50%").stdout,
      sim("--country", "DEU", "--ban", "--from", "FRA").stdout,
      sim("--country", "CHL", "--ban", "--from", "TUV", "--now", "35%|0.2/kg").stdout,
    ];
    const [left, nothing] = [/clothes from other members are left out/, /so nothing changes/];
    expect(partly).toMatch(left);
    expect(partly).not.toMatch(nothing);
    expect(whollyEuropean).toMatch(left);
    expect(whollyEuropean).toMatch(nothing);
    expect(noTrade).not.toMatch(left);
    expect(noTrade).toMatch(nothing);
    expect(noTrade).toMatch(/^Duty: 35% or \$0\.20 per kg, whichever is higher\.$/m);
  }, 60_000);
});

describe("the small levies that the lab leaves out", () => {
  const levies = rowsOf("small-levies.csv").map(([id, percent]) => ({ id: id!, levy: Number(percent) / 100 }));
  /** How much a country's tonnes change, in points, when its general duty does. */
  const change = (duties: Record<string, PresentDuty>, id: string, duty: Duty) => {
    const start = loadBase(LAB_YEARS, duties);
    const policy = policyFor(start, { changes: [{ kind: "duty", importers: [id], exporters: "general", duty }] });
    const { tonnes } = outcomeOf(start, policy, solve(start, policy, MIDDLE), MIDDLE).importers.find((c) => c.id === id)!;
    return 100 * (tonnes.after / tonnes.before - 1);
  };

  it("come to less than 5% each, and move no answer by more than the document says", () => {
    let most = 0;
    for (const { id, levy } of levies) {
      expect(levy, id).toBeLessThan(0.05);
      const { percent, perKg, rule, deals = {} } = labDuties[id]!;
      const on = (duty: Duty): Duty => ({ ...duty, percent: duty.percent + levy });
      const withLevy = { ...labDuties, [id]: { ...on({ percent, perKg, rule }), deals: Object.fromEntries(Object.entries(deals).map(([s, rate]) => [s, rate + levy])) } };
      for (const duty of [{ percent: 0, perKg: 0, rule: "sum" }, { percent: 2 * percent, perKg: 2 * perKg, rule }, { percent: 0, perKg: 2.5, rule: "sum" }] as Duty[]) {
        most = Math.max(most, Math.abs(change(labDuties, id, duty) - change(withLevy, id, on(duty))));
      }
    }
    const said = /move by at most ([\d.]+) points/.exec(readFileSync("docs/MODEL.md", "utf8"));
    expect(Number(said?.[1])).toBeCloseTo(most, 1);
  });
});
