// How far imports wander when no tariff changes: every country, in every year in which section 10.3 of docs/MODEL.md would
// let it stand in for "nothing happened", measured the way the tests are.
//   node scripts/quiet-years.ts
import { readFileSync } from "node:fs";
import { countries } from "../src/model/node.ts";
import { average, comparing, percentile, span, TONNES, tonnesIn } from "./compare.ts";

const { quiet, measure } = comparing(JSON.parse(readFileSync("src/model/events/known.json", "utf8")).events);
const moves: number[] = [];
for (const year of span(1998, 2021)) {
  for (const { id } of countries) {
    if (average(id, span(year - 3, year - 1)) < TONNES || !quiet(id, year)) continue;
    if (!span(year, year + 2).every((y) => tonnesIn(id, y) > 0)) continue;
    moves.push(Math.abs(measure(id, year, year).row.happened));
  }
}
const times = (share: number) => Math.exp(percentile(moves, share)).toFixed(2);
console.log(`${moves.length} quiet country-years. Half stay within ${times(0.5)} times of similar countries, and nine in ten within ${times(0.9)} times.`);
