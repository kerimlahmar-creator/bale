import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The page and the documents say how strong a new test would be. The program that works it out must still say the same.
it("gives the strength of a new test that the documents and the scorecard page name", () => {
  const said = execFileSync("node", ["scripts/strength.ts"], { encoding: "utf8" });
  const doc = readFileSync("docs/research/stronger-tests.md", "utf8");
  expect(said).toContain("\n12 changes. Luck alone reaches 1.4 times");
  expect(said).toContain("told from no reaction 29% of the time");
  expect(said).toContain("With 20 more changes of a quarter of the price: 50%");
  expect(doc).toContain("only **29% of the time**");
  expect(doc).toContain("1.4 times as strongly");
  expect(readFileSync("docs/MODEL.md", "utf8")).toContain("only 29% of the time");
  expect(readFileSync("src/site/pages/scorecard.tsx", "utf8").replace(/\s+/g, " ")).toContain("such a test would show it only 3 times in 10");
  for (const [, id, year, tonnes] of said.matchAll(/^(\w{3}) (\d{4}): the model says (-?\d+)% tonnes$/gm)) {
    expect(doc, `${id} ${year}`).toContain(Number(tonnes) > 0 ? `+${tonnes}%` : `${tonnes}%`);
  }
}, 30_000);
