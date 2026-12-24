// Import duty on worn clothing (HS 630900) for every country and year in the World Bank's WITS / UNCTAD TRAINS.
// These are the general ("most favoured nation") rates as reported. WITS turns only percentage duties into
// numbers, so a duty per kilo is counted but not valued. `docs/MODEL.md` says how that is handled.
//
//   node scripts/fetch-tariffs.mjs          writes data-raw/wits/<number>.json, one file per country
//
// It asks for all our places and for all that the service lists: scripts/wits.mjs. An answer takes up to a minute, so
// this asks four at a time and skips what it already has. If a country is still without an answer at the end, it stops
// with an error, and build-duties.mjs refuses to go on without it.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { KEPT_LIST, LIST, toAsk } from "./wits.mjs";

const out = "data-raw/wits";
mkdirSync(out, { recursive: true });

/** Three tries. `whole` throws if the answer is not one that can be kept. */
async function ask(url, whole, seconds) {
  for (let attempt = 1; ; attempt++) {
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(seconds * 1000) });
      const text = await reply.text();
      // Only this answer means that there is nothing. An empty one means that the service is down.
      if (reply.status === 404 && text.includes("NoRecordsFound")) return "null";
      if (!reply.ok) throw new Error(`the service answered ${reply.status}`);
      whole(text);
      return text;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((done) => setTimeout(done, 5000 * attempt));
    }
  }
}

const list = await ask(LIST, toAsk, 60);
writeFileSync(KEPT_LIST, list);
const all = [...toAsk(list)];
const queue = all.filter(([code]) => !existsSync(`${out}/${code}.json`));
const failed = [];
let done = all.length - queue.length;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [code, name] = next;
      const url = `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${code}/partner/000/product/630900/year/all/datatype/reported?format=JSON`;
      try {
        const text = await ask(url, JSON.parse, 150);
        writeFileSync(`${out}/${code}.json`, text);
        console.log(`${++done} of ${all.length}: ${name}${text === "null" ? ", nothing on record" : ""}`);
      } catch (error) {
        failed.push(name);
        console.log(`${name} failed: ${String(error).slice(0, 80)}`);
      }
    }
  }),
);
if (failed.length) {
  console.error(`${failed.length} of ${all.length} have no answer yet: ${failed.join(", ")}. Run this again.`);
  process.exit(1);
}
