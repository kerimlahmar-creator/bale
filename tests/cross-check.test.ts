// docs/MODEL.md was turned into code twice, separately: in src/model/ for the website, and in python/ to check it.
// python/make_cross_check.py wrote down what the Python version says about 50 made-up scenarios. The website's
// version has to say the same.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MIDDLE } from "../src/model/draws.ts";
import { members } from "../src/model/eu.ts";
import { loadBase } from "../src/model/node.ts";
import { outcomeOf } from "../src/model/outcome.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import type { Change, Duty, Pair, Params } from "../src/model/types.ts";

/** By country: one number, or the numbers before and after. */
type Table = Record<string, number | number[]>;
type Column =
  | "exportPrice" | "exportTonnes" | "exportValue" | "sellers"
  | "importPrice" | "importTonnes" | "importValue" | "revenue" | "buyers" | "newClothes" | "shopPrice";
type Case = {
  name: string;
  years: number[];
  params: Params;
  duties: Record<string, Duty>;
  changes: Change[];
  expected: Record<Column, Table> & { worldTonnes: number[]; pricedOut: string[] };
};

const { union, middle, scenarios }: { union: Record<string, string[]>; middle: Params; scenarios: Case[] } = JSON.parse(
  readFileSync(new URL("fixtures/cross-check.json", import.meta.url), "utf8"),
);

/** The largest relative difference that section 12 of docs/MODEL.md allows. */
const LIMIT = 1e-6;
/**
 * A share of almost nothing says little, so a number closer to zero than this is compared as if it were this big:
 * one kilo of clothes, one dollar, or a thousandth of a price.
 */
const FLOOR = 0.001;

it("covers the 50 scenarios that section 12 asks for", () => {
  expect(scenarios).toHaveLength(50);
});

// Two tables that were typed in twice.
it.each(Object.entries(union))("both versions have the same members of the European Union in %s", (year, ids) => {
  expect([...members(Number(year))].sort()).toEqual(ids);
});

it("both versions have the same middle values for the six numbers of section 9", () => {
  expect(MIDDLE).toEqual(middle);
});

describe("the Python version says the same about", () => {
  it.each(scenarios)("$name", ({ years, params, duties, changes, expected }) => {
    const base = loadBase(years, duties);
    const policy = policyFor(base, { changes });
    const solution = solve(base, policy, params);
    const { importers, exporters, worldTonnes, pricedOut } = outcomeOf(base, policy, solution, params);

    const near = (what: string, got: number, python: number, size = Math.max(Math.abs(python), FLOOR)) =>
      expect(Math.abs(got - python) / size, `${what} is ${got} here and ${python} in Python`).toBeLessThan(LIMIT);
    const both = ({ before, after }: Pair) => [before, after];
    const compare = <C extends { id: string }>(
      column: Column, countries: C[], numbers: (c: C) => number[], size?: (c: C) => number,
    ) => {
      const python = expected[column];
      expect(countries.map((c) => c.id).sort(), `the countries in ${column}`).toEqual(Object.keys(python).sort());
      for (const c of countries) {
        const wanted = [python[c.id]!].flat();
        numbers(c).forEach((got, n) => near(`${column} of ${c.id}`, got, wanted[n]!, size?.(c)));
      }
    };

    compare("exportPrice", exporters, (c) => [c.price]);
    compare("exportTonnes", exporters, (c) => both(c.tonnes));
    compare("exportValue", exporters, (c) => both(c.value));
    compare("importPrice", importers, (c) => [c.borderPrice]);
    compare("importTonnes", importers, (c) => both(c.tonnes));
    compare("importValue", importers, (c) => both(c.value));
    compare("revenue", importers, (c) => both(c.revenue));
    compare("shopPrice", importers, (c) => [c.shopPrice]);
    // These three can be zero in a country of any size. Section 12 compares gains as a share of base sales and of base
    // spending (E_j, freight and duty included). New clothes are a difference between two weights, so the larger one
    // is their measure.
    compare("sellers", exporters, (c) => [c.sellers], (c) => c.value.before);
    compare("buyers", importers, (c) => [c.buyers], (c) => c.value.before * (1 + params.freight) + c.revenue.before);
    compare("newClothes", importers, (c) => [c.newClothes], (c) => Math.max(...both(c.tonnes)));

    both(worldTonnes).forEach((got, n) => near("worldTonnes", got, expected.worldTonnes[n]!));
    expect([...pricedOut].sort()).toEqual([...expected.pricedOut].sort());
  });
});
