// Which suppliers pay less than the general duty on used clothes, for the policy lab.
//
//   node scripts/build-lab-deals.mjs    reads data-raw/wits-special/, writes data/lab-deals.csv
//
// One row per importer and rate. For each importer it takes the latest year, 2017 to 2021, in which WITS has any
// rate below the general one. WITS has none at all for 2022 and 2023, only the general duties.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { members } from "../src/model/eu.ts";

const iso = createRequire(import.meta.url)("i18n-iso-countries");
const dir = "data-raw/wits-special";
const rowsOf = (file) => readFileSync(file, "utf8").trim().split("\n").slice(1);
const ids = new Set(JSON.parse(readFileSync("public/data/countries.json", "utf8")).map((c) => c.id));

/** The World Bank's own lists of who is in which group, and three groups read off from where they turn up. */
const groups = new Map(
  rowsOf("data/trade-groups.csv").map((line) => {
    const cells = line.split(",");
    return [cells[0], cells.at(-1).split(" ")];
  }),
);
/** BACI and the World Bank number a few places in their own way. */
const OWN_CODES = {
  490: "S19", 158: "S19", 736: "SDN", 699: "IND", 230: "ETH", 891: "SCG", 842: "USA", 757: "CHE", 579: "NOR",
};

const unknown = new Map();
function countriesIn(code, year, importer) {
  const listed = groups.get(code) ?? [OWN_CODES[code] ?? iso.numericToAlpha3(code)];
  if (listed[0] === undefined) {
    unknown.set(code, [...(unknown.get(code) ?? []), `${importer} ${year}`]);
    return [];
  }
  return listed.flatMap((c) => (c === "EU" ? [...members(year)] : [c])).filter((c) => ids.has(c) && c !== importer);
}

/** WITS stores its rates in a form that turns 5.3 into 5.30000019073486. */
const round = (rate) => (rate === null ? null : +rate.toFixed(3));

const YEARS = [2021, 2020, 2019, 2018, 2017];
const importers = [...new Set(["EU", ...ids])].filter((c) => YEARS.some((y) => existsSync(`${dir}/${c}-${y}.json`)));
const out = [];
for (const importer of importers.sort()) {
  for (const year of YEARS) {
    const file = `${dir}/${importer}-${year}.json`;
    const answer = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
    if (!answer) continue;
    // The partner is the fourth part of the key, although the answer's own header calls it the third.
    const partners = answer.structure.dimensions.series.find((d) => d.id === "PARTNER").values;
    const rates = Object.entries(answer.dataSets[0].series).map(([key, s]) => ({
      code: partners[Number(key.split(":")[3])].id,
      rate: round(Object.values(s.observations)[0][0]),
    }));
    const general = rates.find((r) => r.code === "000")?.rate;
    const lowest = new Map(); // a supplier in two groups can use the better deal
    for (const { code, rate } of rates) {
      if (code === "000" || rate === null) continue;
      for (const c of countriesIn(code, year, importer)) lowest.set(c, Math.min(rate, lowest.get(c) ?? Infinity));
    }
    // A general duty of zero can stand for a duty per kilo, so deals are kept then too and sorted out later.
    const lower = [...lowest].filter(([, rate]) => general === undefined || general === 0 || rate < general);
    if (lower.length === 0) continue;
    for (const [rate, list] of [...Map.groupBy(lower, ([, r]) => r)].sort(([a], [b]) => a - b))
      out.push([importer, year, general ?? "", rate, list.map(([c]) => c).sort().join(" ")]);
    break;
  }
}
writeFileSync("data/lab-deals.csv", "iso3,year,general,rate,suppliers\n" + out.map((r) => r.join(",")).join("\n") + "\n");
console.log(`${new Set(out.map((r) => r[0])).size} of ${importers.length} importers have a deal on record`);
for (const [code, where] of unknown) console.log(`No list of members for ${code}, used by ${where.join(", ")}`);
