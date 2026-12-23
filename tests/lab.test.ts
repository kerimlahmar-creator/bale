// The policy lab: its ready-made cases, and what it says beside a result.
import { describe, expect, it } from "vitest";
import { countries, labDuties, loadBase } from "../src/model/node.ts";
import { drawRanges, MIDDLE } from "../src/model/draws.ts";
import { exceptions, todaysDuty } from "../src/model/notes.ts";
import { outcomeOf } from "../src/model/outcome.ts";
import { LAB_YEARS } from "../src/model/base.ts";
import { actorsOf, decode, encode } from "../src/model/scenario.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import type { Range } from "../src/model/types.ts";
import { CASES } from "../src/site/pages/lab/cases.ts";

const base = loadBase(LAB_YEARS, labDuties);
const ids = countries.map((c) => c.id);

describe("the ready-made cases", () => {
  it.each(CASES.map((c) => [c.name, c] as const))("%s: can be read, solved and shared", (_, { code, source }) => {
    const scenario = decode(code, ids);
    expect(encode(scenario)).toBe(code);
    expect(exceptions(base, scenario)).toEqual([]); // no case tells a reader that part of it does nothing
    const policy = policyFor(base, scenario);
    const solution = solve(base, policy, MIDDLE);
    expect(solution.gap).toBeLessThan(1e-9);
    const { worldTonnes } = outcomeOf(base, policy, solution, MIDDLE);
    expect(Math.abs(worldTonnes.after - worldTonnes.before)).toBeGreaterThan(1);
    if (source) expect(source.url).toMatch(/^https:\/\//);
  });

  it("have different names", () => {
    expect(new Set(CASES.map((c) => c.name)).size).toBe(CASES.length);
  });
});

describe("what is said beside a result", () => {
  const said = (code: string) => exceptions(base, decode(code, ids)).join(" ");

  it("names what a policy leaves out, whichever kind it is", () => {
    const [left, nothing] = [/other members are left out/, /nothing changes/];
    expect(said("FRA.ban")).toMatch(left);
    expect(said("FRA.ban")).not.toMatch(nothing);
    expect(said("FRA.exportBan.DEU")).toMatch(left);
    expect(said("FRA.exportBan.DEU")).toMatch(nothing);
    expect(said("CHL.ban.TUV")).toMatch(nothing);
    expect(said("FRA.supply.1.2x")).toBe(""); // more clothes from France go to its neighbors too
    expect(said("FRA.exportBan.DEU_KEN.ban")).not.toMatch(nothing); // one of the two does something
  });

  it("states today's duty, its trade deals and any ban on paper", () => {
    expect(todaysDuty(undefined, " in Chad")).toBe("Today's duty in Chad: not known, so it counts as zero.");
    expect(todaysDuty(labDuties.KEN)).toMatch(/^Today's duty: 35% or \$0\.20 per kg, whichever is higher\. \d+ countries have a trade deal/);
    const banned = Object.values(labDuties).find((d) => d.ban)!;
    expect(todaysDuty(banned)).toContain(`On paper: ${banned.ban}`);
  });
});

describe("whose rules change", () => {
  const actors = (code: string) => actorsOf(decode(code, ids));

  it("tells buyers from sellers, and names each once", () => {
    expect(actors("KEN-UGA.duty.50p-0kg.sum_KEN.ban.USA")).toEqual({ buyers: ["KEN", "UGA"], sellers: [] });
    expect(actors("USA.supply.1.2x_USA-CAN.exportBan.KEN_KEN.ban")).toEqual({ buyers: ["KEN"], sellers: ["USA", "CAN"] });
  });

  it("adds a group up within each draw", () => {
    const ranges = (code: string) => {
      const scenario = decode(code, ids);
      return drawRanges(base, policyFor(base, scenario), 30, 1, actorsOf(scenario));
    };
    const one = ranges("KEN.duty.0p-2.5kg.sum.general");
    const kenya = one.importers.find((c) => c.id === "KEN")!;
    expect(one.together.buyers.tonnes).toEqual(kenya.tonnes);
    expect(one.together.buyers.revenue).toEqual(kenya.revenue);
    expect(one.together.sellers.tonnes).toEqual({ low: 0, high: 0 });

    const two = ranges("KEN-UGA.duty.0p-2.5kg.sum.general");
    const [ken, uga] = ["KEN", "UGA"].map((id) => two.importers.find((c) => c.id === id)!.tonnes) as [Range, Range];
    const { low, high } = two.together.buyers.tonnes;
    expect(low / (ken.low + uga.low)).toBeCloseTo(1, 1); // about the sum, because one policy moves both the same way
    expect(high / (ken.high + uga.high)).toBeCloseTo(1, 1);
    expect(high).toBeGreaterThan(ken.high);

    const giver = ranges("USA.supply.1.2x");
    expect(giver.together.sellers.tonnes).toEqual(giver.exporters.find((c) => c.id === "USA")!.tonnes);
  }, 60_000);
});
