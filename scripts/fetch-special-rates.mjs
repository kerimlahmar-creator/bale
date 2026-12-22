// Lower duties for some suppliers (trade deals, poor-country schemes) around each tariff change in set B.
//
//   node scripts/fetch-special-rates.mjs    asks WITS and keeps the answers in data-raw/wits-special/
//
// Order: find-changes, this, build-special-rates, find-changes again.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { candidates } from "./special-candidates.mjs";

const iso = createRequire(import.meta.url)("i18n-iso-countries");
const dir = "data-raw/wits-special";
mkdirSync(dir, { recursive: true });
const jobs = [...new Set(candidates.flatMap((e) => [-1, 0, 1, 2].map((k) => `${e.country} ${e.year + k}`)))]
  .map((job) => job.split(" "))
  .filter(([country, year]) => !existsSync(`${dir}/${country}-${year}.json`));
console.log(`${jobs.length} questions to ask`);

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function ask([country, year]) {
  const reporter = iso.alpha3ToNumeric(country);
  const url = `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${reporter}/partner/all/product/630900/year/${year}/datatype/reported?format=JSON`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(150_000) });
      const text = await reply.text();
      if (reply.status === 404 && text.includes("NoRecordsFound")) return "null";
      // A rate the service cannot value comes back as an empty slot, which is not valid JSON.
      if (reply.ok) return JSON.stringify(JSON.parse(text.replaceAll("[,", "[null,")));
    } catch {}
    await wait(3000 * attempt);
  }
  return undefined;
}
let done = 0;
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const answer = await ask(job);
      if (answer) writeFileSync(`${dir}/${job.join("-")}.json`, answer);
      console.log(`${++done} ${job.join(" ")} ${answer === undefined ? "failed" : answer === "null" ? "none" : "ok"}`);
    }
  }),
);
