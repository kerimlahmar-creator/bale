// How far the tests rest on the countries they are compared with: docs/MODEL.md, section 11. Changes nothing.
//   node scripts/comparison.ts
import { readFileSync } from "node:fs";
import { isScored, verdict, type Row, type Scorecard } from "../src/data/scorecard.ts";
import { average, logRatio, percentile, span } from "./compare.ts";

const linesOf = (file: string) => readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const { rows }: Scorecard = JSON.parse(readFileSync("public/data/scorecard.json", "utf8"));

/** When each country in data/bans.csv closed. Haiti never did: its ban is hardly enforced. The others were closed all along, or nobody says since when. */
const SINCE: Record<string, number> = { BOL: 2007, DZA: 2012, HTI: Infinity, IDN: 2015, IND: 2004, PER: 2005, PRY: 2000, SDN: 2022, ZWE: 2015 };
const closed = ({ windowYears }: Row) => linesOf("data/bans.csv").map(([id]) => id!).filter((id) => (SINCE[id] ?? 0) <= windowYears.at(-1)!);

/** Section 10.3 again, without some of the countries. */
function without(row: Row, out: string[]) {
  const { raw, low, high, windowYears, baseYears } = row;
  const controls = row.controls.filter((id) => !out.includes(id));
  const change = (id: string) => logRatio(average(id, windowYears), average(id, baseYears));
  const middle = (skip?: string) => percentile(controls.filter((id) => id !== skip).map(change), 0.5);
  const happened = raw - middle();
  const normal = percentile(controls.map((id) => Math.abs(change(id) - middle(id))), 0.9);
  const word = verdict({ ...row, happened, normal, clear: Math.abs(happened) > normal, inRange: happened >= low && happened <= high });
  return `${controls.length} countries, x${Math.exp(happened).toFixed(2)}, normal x${Math.exp(normal).toFixed(2)}, ${word}`;
}

const scored = rows.filter(isScored);
for (const row of scored) {
  console.log(`${row.id}: off by x${Math.exp(Math.abs(row.happened - row.model)).toFixed(2)}`);
  for (const [name, out] of [["as published", []], ["without St Vincent", ["VCT"]], ["without closed countries", closed(row)]] as const) console.log(`  ${name}: ${without(row, [...out])}`);
}

// "Quiet" is the word of one tariff database, and it has gaps.
const onRecord = new Set(linesOf("data/duties.csv").map(([id, year]) => `${id}-${year}`));
const used = scored.flatMap((row) => row.controls.map((id) => span(row.year - 3, Math.max(row.year + 2, row.windowYears.at(-1)!)).every((year) => onRecord.has(`${id}-${year}`))));
console.log(`\n${used.filter((whole) => !whole).length} of ${used.length} comparison countries have a year without a tariff on record`);
