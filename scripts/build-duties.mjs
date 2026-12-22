// Turns the raw WITS answers into data/duties.csv: one row per country and year.
//   node scripts/build-duties.mjs
//
// Columns
//   rate        the general duty as WITS reports it, in percent (simple average over the country's tariff lines)
//   min, max    the lowest and highest line
//   lines       number of tariff lines under 630900
//   per_kilo    how many of those lines are not a percentage (per kilo, or mixed). WITS cannot value them, so when
//               this is above zero, `rate` leaves them out and is not the real duty
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const iso = createRequire(import.meta.url)("i18n-iso-countries");
const dir = "data-raw/wits";
const rows = [];
let empty = 0;
for (const file of readdirSync(dir).sort()) {
  const answer = JSON.parse(readFileSync(`${dir}/${file}`, "utf8"));
  const code = file.replace(".json", "");
  if (!answer) {
    empty++;
    continue;
  }
  const id = code === "918" ? "EU" : iso.numericToAlpha3(code);
  const attributes = answer.structure.attributes.observation;
  const place = (name) => attributes.findIndex((a) => a.id === name);
  const years = answer.structure.dimensions.observation[0].values.map((v) => Number(v.id));
  const observations = Object.values(answer.dataSets[0].series)[0].observations;
  for (const [n, [rate, ...codes]] of Object.entries(observations)) {
    const read = (name) => {
      const at = place(name);
      const value = codes[at];
      return value === null || value === undefined ? "" : (attributes[at].values[value]?.id ?? "");
    };
    rows.push([id, years[n], +Number(rate).toFixed(3), read("MIN_RATE"), read("MAX_RATE"), read("TOTALNOOFLINES"), read("NBR_NA_LINES"), read("TARIFFTYPE")]);
  }
}
rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
writeFileSync("data/duties.csv", "iso3,year,rate,min,max,lines,per_kilo,type\n" + rows.map((r) => r.join(",")).join("\n") + "\n");
console.log(`${new Set(rows.map((r) => r[0])).size} countries, ${rows.length} country-years, ${empty} with nothing on record`);
