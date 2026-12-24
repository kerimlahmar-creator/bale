// Turns the raw WITS answers into data/duties.csv: one row per country and year.
//   node scripts/build-duties.mjs
//
// Columns
//   rate        the general duty as WITS reports it, in percent (simple average over the country's tariff lines)
//   min, max    the lowest and highest line
//   lines       number of tariff lines under 630900
//   per_kilo    how many of those lines are not a percentage (per kilo, or mixed). WITS cannot value them, so when
//               this is above zero, `rate` leaves them out and is not the real duty
//
// It wants an answer for every place that was asked for. A lost one would look like a country without a tariff.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { KEPT_LIST, placeOf, toAsk } from "./wits.mjs";

const dir = "data-raw/wits";
const asked = [...toAsk(readFileSync(KEPT_LIST, "utf8"))];
const lost = asked.filter(([code]) => !existsSync(`${dir}/${code}.json`));
if (lost.length) throw new Error(`No answer on file for ${lost.map(([code, name]) => `${name} (${code})`).join(", ")}. Run scripts/fetch-tariffs.mjs. Nothing was written.`);

const rows = [];
let empty = 0;
for (const [code, name] of asked) {
  const answer = JSON.parse(readFileSync(`${dir}/${code}.json`, "utf8"));
  if (!answer) {
    empty++;
    continue;
  }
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
    const id = placeOf(code, years[n]);
    const row = [id, years[n], +Number(rate).toFixed(3), read("MIN_RATE"), read("MAX_RATE"), read("TOTALNOOFLINES"), read("NBR_NA_LINES"), read("TARIFFTYPE")];
    // Sudan has some years under both of its numbers.
    const twin = rows.find((r) => r[0] === id && r[1] === years[n]);
    if (twin && twin.join() !== row.join()) throw new Error(`${name} has two tariffs for ${years[n]}: ${twin[2]}% and ${row[2]}%.`);
    if (!twin) rows.push(row);
  }
}
rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
writeFileSync("data/duties.csv", "iso3,year,rate,min,max,lines,per_kilo,type\n" + rows.map((r) => r.join(",")).join("\n") + "\n");
console.log(`${new Set(rows.map((r) => r[0])).size} countries, ${rows.length} country-years, ${empty} with nothing on record`);
