// World Bank regions, so countries can be picked in groups.
//   node scripts/fetch-regions.mjs
import { writeFileSync } from "node:fs";
const [, rows] = await (await fetch("https://api.worldbank.org/v2/country?format=json&per_page=400")).json();
const regions = Object.fromEntries(
  rows.filter((r) => r.region.value.trim() !== "Aggregates").map((r) => [r.id, r.region.value.trim()]).sort(),
);
writeFileSync("data/regions.json", JSON.stringify(regions, null, 1) + "\n");
console.log(Object.keys(regions).length, [...new Set(Object.values(regions))]);
