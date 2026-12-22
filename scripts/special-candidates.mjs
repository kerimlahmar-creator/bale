// The tariff changes whose special rates have to be looked up: those that passed every other rule, whether or not
// special rates then ruled them out. Reading only the ones that survived would bring the others back on a rerun.
import { readFileSync } from "node:fs";

const found = JSON.parse(readFileSync("src/model/events/found.json", "utf8"));
const ruledOut = readFileSync("data/changes-left-out.csv", "utf8")
  .trim()
  .split("\n")
  .map((line) => line.split(","))
  .filter((row) => row.at(-1) === "main suppliers have a special rate")
  .map(([country, year]) => ({ country, year: Number(year) }));

export const candidates = [...found, ...ruledOut]
  .map(({ country, year }) => ({ country, year }))
  .sort((a, b) => (a.country < b.country ? -1 : a.country > b.country ? 1 : a.year - b.year));
