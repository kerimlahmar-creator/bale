// What each country's own customs told the United Nations it bought and shipped in all, year by year. BACI works out one
// figure for a route from what both sides wrote down, and the site compares its totals with these. From UN Comtrade.
//
//   node scripts/fetch-own-totals.mjs    writes data/own-totals.csv
//
// One question for each year, so it takes about two minutes. The answers are kept in data-raw/totals/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [FIRST, LAST] = [1995, 2024];
const KEPT = "data-raw/totals";
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

/** [country, "M" for what it bought or "X" for what it shipped, dollars, kilos, 1 if the UN had to estimate some of the kilos]. */
async function ask(year) {
  const file = `${KEPT}/${year}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=6309&flowCode=M,X&partnerCode=0&partner2Code=0&customsCode=C00&motCode=0&period=${year}`;
  for (let tries = 1; tries <= 10; tries++) {
    const reply = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
    // An answer that stops halfway is none.
    const data = reply?.ok ? (await reply.json().catch(() => undefined))?.data : undefined;
    if (data) {
      if (data.length >= 500) throw new Error(`The answer for ${year} is cut off`);
      const lines = data.map((row) => [row.reporterCode, row.flowCode, row.primaryValue, row.netWgt, row.isNetWgtEstimated ? 1 : 0]);
      writeFileSync(file, JSON.stringify(lines));
      await rest(2);
      return lines;
    }
    await rest((Number(reply?.headers.get("retry-after")) || tries * 3) + 1);
  }
  throw new Error(`The UN did not answer for ${year}. Run this again later, and it goes on from there.`);
}

const codes = new Map(readFileSync("data/baci-countries.csv", "utf8").trim().split("\n").slice(1).map((line) => line.split(",")).map((cells) => [Number(cells[0]), cells.at(-1)]));
mkdirSync(KEPT, { recursive: true });
const written = [];
for (let year = FIRST; year <= LAST; year++) {
  const found = new Map();
  for (const [reporter, flow, dollars, kilos, estimated] of await ask(year)) {
    const country = codes.get(reporter);
    if (!country) continue;
    // A weight that the UN worked out itself is not what the country's customs counted.
    const cells = [dollars ? (dollars / 1000).toFixed(1) : "", kilos && !estimated ? (kilos / 1000).toFixed(1) : ""];
    found.set(country, { ...found.get(country), [flow]: cells });
  }
  for (const [country, { M = ["", ""], X = ["", ""] }] of [...found].sort(([a], [b]) => (a < b ? -1 : 1))) written.push([year, country, ...M, ...X].join(","));
}
writeFileSync("data/own-totals.csv", `year,country,bought_kusd,bought_tonnes,shipped_kusd,shipped_tonnes\n${written.join("\n")}\n`);
console.log(`${written.length} lines in data/own-totals.csv`);
