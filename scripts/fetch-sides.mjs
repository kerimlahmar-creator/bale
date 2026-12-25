// What is in each country's report to the United Nations, on both sides of its trade. Some reports have only what a country
// bought, or only what it shipped. Then no used clothes in them does not mean that its customs counted none. From UN Comtrade.
//
//   node scripts/fetch-sides.mjs    writes data/reported-sides.csv
//
// For each year and side it writes one of these:
//   used      used clothes are in the report, and in data/own-totals.csv
//   none      no used clothes, but other goods of their chapter (63: blankets, curtains, sacks), so customs counted none
//   chapter   the whole chapter is not in it, but other trade is
//   side      nothing at all on this side
//
// Two questions for each year, so it takes about four minutes. The answers are kept in data-raw/sides/. Run it again after
// scripts/fetch-own-totals.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [FIRST, LAST] = [1995, 2024];
const KEPT = "data-raw/sides";
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const lines = (file) => readFileSync(file, "utf8").trim().split("\n").slice(1).map((line) => line.split(","));

/** [country, "M" for what it bought or "X" for what it shipped, dollars]. */
async function ask(year, goods) {
  const file = `${KEPT}/${year}-${goods}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=${goods}&flowCode=M,X&partnerCode=0&partner2Code=0&customsCode=C00&motCode=0&period=${year}`;
  for (let tries = 1; tries <= 10; tries++) {
    const reply = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
    // An answer that stops halfway is none.
    const data = reply?.ok ? (await reply.json().catch(() => undefined))?.data : undefined;
    if (data) {
      if (data.length >= 500) throw new Error(`The answer for ${year} is cut off`);
      const found = data.map((row) => [row.reporterCode, row.flowCode, row.primaryValue]);
      writeFileSync(file, JSON.stringify(found));
      await rest(2);
      return found;
    }
    await rest((Number(reply?.headers.get("retry-after")) || tries * 3) + 1);
  }
  throw new Error(`The UN did not answer for ${year}. Run this again later, and it goes on from there.`);
}

const codes = new Map(lines("data/baci-countries.csv").map((cells) => [Number(cells[0]), cells.at(-1)]));
const own = new Map(lines("data/own-totals.csv").map(([year, country, bought, , shipped]) => [`${year} ${country}`, { M: bought, X: shipped }]));
mkdirSync(KEPT, { recursive: true });
const written = [];
for (let year = FIRST; year <= LAST; year++) {
  const has = async (goods) => new Set((await ask(year, goods)).flatMap(([reporter, flow, dollars]) => (codes.has(reporter) && dollars > 0 ? [`${codes.get(reporter)} ${flow}`] : [])));
  const [chapter, all] = [await has("63"), await has("TOTAL")];
  const counted = [...own.keys()].filter((key) => key.startsWith(`${year} `)).map((key) => key.slice(5));
  const countries = new Set([...counted, ...[...chapter, ...all].map((key) => key.split(" ")[0])]);
  for (const country of [...countries].sort()) {
    const sides = ["M", "X"].map((flow) => {
      if (Number(own.get(`${year} ${country}`)?.[flow])) return "used";
      const key = `${country} ${flow}`;
      return chapter.has(key) ? "none" : all.has(key) ? "chapter" : "side";
    });
    written.push([year, country, ...sides].join(","));
  }
}
writeFileSync("data/reported-sides.csv", `year,country,bought,shipped\n${written.join("\n")}\n`);
console.log(`${written.length} lines in data/reported-sides.csv`);
