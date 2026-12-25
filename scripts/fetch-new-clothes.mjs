// All the new clothes that Rwanda told the United Nations it bought from abroad, year by year. The trade ministry's own table,
// data/rwanda-new-clothes.csv, has only four kinds of clothes. From UN Comtrade.
//
//   node scripts/fetch-new-clothes.mjs    writes data/rwanda-all-new-clothes.csv
//
// The UN has no weight for clothes as a whole, so this adds up the 34 kinds there are: 6101 to 6117 and 6201 to 6217. The
// answers are kept in data-raw/new-clothes/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const YEARS = [2013, 2014, 2015, 2016, 2017, 2018, 2019];
const KINDS = [61, 62].flatMap((chapter) => Array.from({ length: 17 }, (_, n) => 100 * chapter + n + 1));
const KEPT = "data-raw/new-clothes";
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

/** [kind, dollars, kilos, 1 if the UN had to estimate some of the kilos]. */
async function ask(year) {
  const file = `${KEPT}/${year}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=646&cmdCode=${KINDS}&flowCode=M&partnerCode=0&partner2Code=0&customsCode=C00&motCode=0&period=${year}`;
  for (let tries = 1; tries <= 6; tries++) {
    const reply = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
    // An answer that stops halfway is none.
    const data = reply?.ok ? (await reply.json().catch(() => undefined))?.data : undefined;
    if (data) {
      const lines = data.map((row) => [row.cmdCode, row.primaryValue, row.netWgt, row.isNetWgtEstimated ? 1 : 0]);
      if (new Set(lines.map(([kind]) => kind)).size !== lines.length) throw new Error(`The answer for ${year} has a kind twice`);
      writeFileSync(file, JSON.stringify(lines));
      await rest(2);
      return lines;
    }
    await rest((Number(reply?.headers.get("retry-after")) || tries * 3) + 1);
  }
  throw new Error(`The UN did not answer for ${year}. Run this again later, and it goes on from there.`);
}

mkdirSync(KEPT, { recursive: true });
const rows = [];
for (const year of YEARS) {
  const lines = await ask(year);
  const sum = (column, some = () => true) => (lines.filter(some).reduce((total, line) => total + (line[column] ?? 0), 0) / 1000).toFixed(1);
  rows.push([year, sum(1), sum(2), sum(2, (line) => line[3])].join(","));
}
writeFileSync("data/rwanda-all-new-clothes.csv", ["year,value_kusd,tonnes,tonnes_the_un_estimated", ...rows].join("\n") + "\n");
console.log(`${rows.length} years`);
