// Import duty on worn clothing (HS 630900) for every country and year in the World Bank's WITS / UNCTAD TRAINS.
// These are the general ("most favoured nation") rates as reported. WITS turns only percentage duties into
// numbers, so a duty per kilo is counted but not valued. `docs/MODEL.md` says how that is handled.
//
//   node scripts/fetch-tariffs.mjs          writes data-raw/wits/<reporter>.json, one file per country
//
// The service takes up to a minute to answer, so this asks four at a time and skips what it already has.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const iso = createRequire(import.meta.url)("i18n-iso-countries");
const out = "data-raw/wits";
mkdirSync(out, { recursive: true });

const countries = JSON.parse(readFileSync("public/data/countries.json", "utf8"));
const reporters = new Map([["918", "EU"]]); // the EU reports once for all its members
for (const c of countries) {
  const code = iso.alpha3ToNumeric(c.id);
  if (code) reporters.set(code, c.id);
}

const queue = [...reporters].filter(([code]) => !existsSync(`${out}/${code}.json`));
let done = 0;
async function ask(code, name) {
  const url = `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${code}/partner/000/product/630900/year/all/datatype/reported?format=JSON`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(150_000) });
      const text = await reply.text();
      // Only this answer means that there is nothing. An empty one means that the service is down.
      if (reply.status === 404 && text.includes("NoRecordsFound")) {
        writeFileSync(`${out}/${code}.json`, "null"); // the service has nothing for this country
        return "none";
      }
      if (!reply.ok) throw new Error(String(reply.status));
      JSON.parse(text);
      writeFileSync(`${out}/${code}.json`, text);
      return "ok";
    } catch (error) {
      if (attempt === 3) return `failed: ${String(error).slice(0, 80)}`;
      await new Promise((r) => setTimeout(r, 5000 * attempt));
    }
  }
  return `failed: ${name}`;
}
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const result = await ask(...next);
      console.log(`${++done} ${next[1]} ${result}`);
    }
  }),
);
