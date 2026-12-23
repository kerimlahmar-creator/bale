// Lower duties for some suppliers: trade deals and schemes for poor countries.
//
//   node scripts/fetch-special-rates.mjs          around each tariff change in set B
//   node scripts/fetch-special-rates.mjs --lab    2017 to 2021 for every sizeable importer, for the policy lab
//
// It asks WITS and keeps the answers in data-raw/wits-special/, one file per country and year. An answer takes a
// minute or more however many countries are in the question, and the service seems to take one question at a time.
// So it asks about several countries at once and waits for each answer. Run it again to pick up what failed.
// Order for set B: find-changes, this, build-special-rates, find-changes again. For the lab: this, build-lab-deals.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { members } from "../src/model/eu.ts";
import { candidates } from "./special-candidates.mjs";

const iso = createRequire(import.meta.url)("i18n-iso-countries");
const dir = "data-raw/wits-special";
mkdirSync(dir, { recursive: true });

/** The European Union has one tariff, which WITS files under 918. */
const numberOf = (country) => (country === "EU" ? "918" : iso.alpha3ToNumeric(country));

/** Countries that bought at least 500 tonnes a year in the lab's base years. They make up 99.9% of the trade. */
function sizeable() {
  const { years, usedInTonnes } = JSON.parse(readFileSync("public/data/yearly.json", "utf8"));
  const base = [2021, 2022, 2023].map((y) => years.indexOf(y));
  const union = members(2023);
  return [
    "EU",
    ...Object.keys(usedInTonnes).filter(
      (c) => !union.has(c) && numberOf(c) && base.reduce((sum, n) => sum + usedInTonnes[c][n], 0) / 3 >= 500,
    ),
  ];
}
/** The latest years first. WITS has only general duties for 2022 and 2023. */
const LAB_YEARS = [2021, 2020, 2019, 2018, 2017];
const wanted = process.argv.includes("--lab")
  ? sizeable().flatMap((country) => LAB_YEARS.map((year) => ({ country, year })))
  : candidates.flatMap((e) => [-1, 0, 1, 2].map((k) => ({ country: e.country, year: e.year + k })));
const missing = wanted.filter((e) => !existsSync(`${dir}/${e.country}-${e.year}.json`));
const jobs = [];
for (const [year, list] of Map.groupBy(missing, (e) => e.year)) {
  const countries = [...new Set(list.map((e) => e.country))];
  while (countries.length) jobs.push({ year, countries: countries.splice(0, 12) });
}
jobs.sort((a, b) => b.year - a.year);
console.log(`${missing.length} answers to get in ${jobs.length} questions`);

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function ask({ year, countries }) {
  const reporters = countries.map(numberOf).join(";");
  const url = `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${reporters}/partner/all/product/630900/year/${year}/datatype/reported?format=JSON`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(240_000) });
      const text = await reply.text();
      if (reply.status === 404 && text.includes("NoRecordsFound")) return null;
      // A rate the service cannot value comes back as an empty slot, which is not valid JSON.
      if (reply.ok) return JSON.parse(text.replaceAll("[,", "[null,"));
    } catch {}
    await wait(3000 * attempt);
  }
  return undefined;
}

/** One country's part of an answer. The partner is the fourth part of the key and the country asked about the fifth. */
function part(answer, country) {
  const reporters = answer?.structure.dimensions.series.find((d) => d.id === "REPORTER").values ?? [];
  const at = reporters.findIndex((r) => r.id === numberOf(country));
  if (at < 0) return null;
  const mine = Object.entries(answer.dataSets[0].series).filter(([key]) => key.split(":")[4] === String(at));
  return { ...answer, dataSets: [{ ...answer.dataSets[0], series: Object.fromEntries(mine) }] };
}

let done = 0;
let failed = 0;
for (const job of jobs) {
  const answer = await ask(job);
  if (answer !== undefined)
    for (const country of job.countries)
      writeFileSync(`${dir}/${country}-${job.year}.json`, JSON.stringify(part(answer, country)));
  console.log(`${++done} of ${jobs.length}: ${job.year} ${job.countries.join(" ")} ${answer === undefined ? "failed" : "ok"}`);
  failed = answer === undefined ? failed + 1 : 0;
  if (failed === 3) {
    console.log("Three failures in a row, so the service is probably down. Try again later.");
    process.exit(1);
  }
}
