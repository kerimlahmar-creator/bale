import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Yearly } from "../src/data/format.ts";
import { isScored, verdict, type Scorecard } from "../src/data/scorecard.ts";
import { dependsOnWeights } from "../src/site/pages/scorecard/words.ts";

const row = (model: number, low: number, high: number, happened: number, normal: number) => ({
  model, happened, normal,
  inRange: happened >= low && happened <= high,
  clear: Math.abs(happened) > normal,
});

describe("the word for a row on the scorecard", () => {
  it.each([
    ["In range", row(-0.7, -1, -0.4, -0.8, 0.3)],
    ["Too weak", row(-0.2, -0.3, -0.1, -0.9, 0.5)],
    ["Too strong", row(-1.5, -2, -1, -0.5, 0.3)],
    ["Wrong way", row(-0.7, -1, -0.4, 0.6, 0.3)],
    // No bigger than normal, but a change the size the model said would have stood out.
    ["Too strong", row(-1.5, -2, -1, -0.2, 0.3)],
    ["Can't tell", row(-0.2, -0.3, -0.1, -0.2, 0.5)],
    ["Can't tell", row(-0.2, -0.3, -0.1, 0.2, 0.5)],
  ])("is %s", (word, r) => expect(verdict(r)).toBe(word));
});

it("says of the real tests that count which ones have years that the country's own customs dispute", () => {
  const card = JSON.parse(readFileSync("public/data/scorecard.json", "utf8")) as Scorecard;
  const found = card.rows.filter((r) => r.own);
  expect(found.map((r) => r.id)).toEqual(["angola-2020", "DZA-2002"]);
  expect(found.every(isScored)).toBe(true);
  const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
  for (const { country, own } of found) {
    for (const { year, here, own: theirs } of own!.years) {
      expect(here / yearly.usedInTonnes[country]![yearly.years.indexOf(year)]!, `${country} in ${year}`).toBeCloseTo(1, 3);
      expect(theirs / yearly.own.usedIn[country]![year]!.tonnes!, `${country} in ${year}`).toBeCloseTo(1, 3);
    }
  }
  expect(dependsOnWeights(card.rows, (id) => (id === "AGO" ? "Angola" : id))).toBe("By the weights of its own customs, Angola 2020 would be outside and judged “Too weak”.");
});
