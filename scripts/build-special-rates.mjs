// How much of each country's base trade came from suppliers that paid less than the general tariff.
//
//   node scripts/build-special-rates.mjs    reads data-raw/wits-special/, writes data/special-rates.csv
//
// Rule 7 of docs/MODEL.md section 10.1 B. "Paid less" means a special rate at least 5 points under the general one.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { decodeFlows } from "../src/data/format.ts";
import { members } from "../src/model/eu.ts";
import { candidates } from "./special-candidates.mjs";

const iso = createRequire(import.meta.url)("i18n-iso-countries");
const LOWER = 5;

/** Groups of countries WITS names by code, for the groups that turn up around the changes in set B. */
const list = (text) => () => text.split(" ");
const EFTA = list("CHE ISL LIE NOR");
const ASEAN = list("BRN IDN KHM LAO MMR MYS PHL SGP THA VNM");
const ARAB = list("ARE BHR COM DJI DZA EGY IRQ JOR KWT LBN LBY MAR MRT OMN PSE QAT SAU SDN SOM SYR TUN YEM");
const COMESA = list("BDI COM DJI EGY KEN LBY MDG MUS MWI RWA SDN SYC ZMB ZWE");
const GROUPS = {
  918: members,
  N04: members,
  N63: members, // EU25, also used for years before those countries joined
  // WITS gives A84 no name. In Morocco's 2021 tariff it stands beside the United Kingdom, EFTA and Turkey with the
  // same 25%, and no other line covers the European Union, so it is read as the European Union.
  A84: members,
  N56: EFTA,
  A39: EFTA,
  N44: ASEAN,
  N52: ASEAN,
  C02: () => [...ASEAN(), "AUS", "NZL"],
  N62: ARAB,
  C57: ARAB, // no name either; it stands beside the United Arab Emirates with the same 20%
  M08: list("EGY JOR LBN MAR PSE TUN"),
  N27: COMESA,
  N28: COMESA,
  M05: COMESA,
  M12: COMESA,
  N23: COMESA,
  A07: COMESA,
  M06: list("COM MDG MUS SYC"),
  P21: list("BDI KEN RWA TZA UGA"),
  N33: list("BOL COL ECU PER VEN"),
  N37: list("ARG BRA PRY URY VEN"),
  N34: list("CRI GTM HND NIC SLV"),
  N66: list("ATG BHS BLZ BRB DMA GRD GUY HTI JAM KNA LCA MSR SUR TTO VCT"),
  N47: list("AFG BGD BTN IND LKA MDV NPL PAK"),
  N48: list("BTN MDV NPL"),
  N59: list("CAF CMR COG GAB GNQ TCD"),
  N80: list("ARM AZE BLR GEO KAZ KGZ MDA RUS TJK TKM UKR UZB"),
};
const ids = JSON.parse(readFileSync("public/data/countries.json", "utf8")).map((c) => c.id);

/** Tonnes from each supplier over the three base years. */
function suppliers(country, year) {
  const sum = new Map();
  for (const y of [year - 3, year - 2, year - 1]) {
    const f = decodeFlows(Uint8Array.from(readFileSync(`public/data/flows/${y}.bin`)).buffer);
    f.to.forEach((to, k) => {
      if (ids[to] === country) sum.set(ids[f.from[k]], (sum.get(ids[f.from[k]]) ?? 0) + f.tonnes[k]);
    });
  }
  return sum;
}

const strange = new Set();
const rows = [];
for (const { country, year } of candidates) {
  const lower = new Set();
  let asked = 0;
  for (const y of [year - 1, year, year + 1, year + 2]) {
    const file = `data-raw/wits-special/${country}-${y}.json`;
    if (!existsSync(file)) continue;
    asked++;
    const answer = JSON.parse(readFileSync(file, "utf8"));
    if (!answer) continue;
    const partners = answer.structure.dimensions.series.find((d) => d.id === "PARTNER").values;
    const rates = Object.entries(answer.dataSets[0].series).map(([key, s]) => ({
      // The partner is the fourth part of the key, although the answer's own header calls it the third.
      code: partners[Number(key.split(":")[3])].id,
      rate: Object.values(s.observations)[0][0],
    }));
    const general = rates.find((r) => r.code === "000")?.rate;
    if (general === undefined) continue;
    for (const { code, rate } of rates) {
      if (code === "000" || rate === null || rate > general - LOWER) continue;
      if (GROUPS[code]) for (const id of GROUPS[code](y)) lower.add(id);
      else if (iso.numericToAlpha3(code)) lower.add(iso.numericToAlpha3(code));
      else strange.add(`${code} ${partners.find((p) => p.id === code).name}`);
    }
  }
  const from = suppliers(country, year);
  const total = [...from.values()].reduce((s, x) => s + x, 0);
  const paidLess = [...from].filter(([id]) => lower.has(id)).sort((a, b) => b[1] - a[1]);
  const share = paidLess.reduce((s, [, x]) => s + x, 0) / total;
  rows.push([country, year, asked, share.toFixed(4), paidLess.slice(0, 6).map(([id]) => id).join(" ")]);
}
writeFileSync("data/special-rates.csv", "iso3,year,years_asked,share,suppliers\n" + rows.map((r) => r.join(",")).join("\n") + "\n");
for (const r of rows) console.log(r.join("  "));
if (strange.size) throw new Error(`Say who is in these groups first: ${[...strange].join("; ")}`);
