// Which suppliers pay less than the general duty on used clothes, for the policy lab.
//
//   node scripts/build-lab-deals.mjs    reads data-raw/wits-special/, writes data/lab-deals.csv
//
// One row per importer, year and rate. For each importer it takes the latest year, 2017 to 2021, in which WITS has
// any rate below the general one. WITS has none at all for 2022 and 2023, only the general duties.
//
// Since 2018 some rates are for groups whose members the World Bank doesn't list. A year with such a group can't show
// that a deal has ended, so the deals of the years before it are kept.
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
    return undefined;
  }
  return listed.flatMap((c) => (c === "EU" ? [...members(year)] : [c])).filter((c) => ids.has(c) && c !== importer);
}

/** WITS stores its rates in a form that turns 5.3 into 5.30000019073486. */
const round = (rate) => (rate === null ? null : +rate.toFixed(3));

const YEARS = [2017, 2018, 2019, 2020, 2021];
const importers = [...new Set(["EU", ...ids])].filter((c) => YEARS.some((y) => existsSync(`${dir}/${c}-${y}.json`)));
const out = [];
for (const importer of importers.sort()) {
  let deals = new Map(); // each supplier's year, general duty and own rate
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
    // A general duty of zero can stand for a duty per kilo, so deals are kept then too and sorted out later.
    const lower = rates.filter(
      ({ code, rate }) => code !== "000" && rate !== null && (general === undefined || general === 0 || rate < general),
    );
    if (lower.length === 0) continue;
    const found = new Map();
    let unlisted = false;
    for (const { code, rate } of lower) {
      const suppliers = countriesIn(code, year, importer);
      if (!suppliers) unlisted = true;
      // A supplier in two groups can use the better deal.
      for (const c of suppliers ?? []) found.set(c, [year, general ?? "", Math.min(rate, found.get(c)?.[2] ?? Infinity)]);
    }
    deals = unlisted ? new Map([...deals, ...found]) : found;
  }
  const rows = Map.groupBy(deals.keys(), (c) => deals.get(c).join(","));
  for (const [row, suppliers] of [...rows].sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })))
    out.push([importer, row, suppliers.sort().join(" ")]);
}
writeFileSync("data/lab-deals.csv", "iso3,year,general,rate,suppliers\n" + out.map((r) => r.join(",")).join("\n") + "\n");
console.log(`${new Set(out.map((r) => r[0])).size} of ${importers.length} importers have a deal on record`);
for (const [code, where] of unknown) console.log(`No list of members for ${code}, used by ${where.join(", ")}`);
