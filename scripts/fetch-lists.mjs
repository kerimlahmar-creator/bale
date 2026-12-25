// Which shipments only one side wrote down. BACI has one figure for a route, worked out from what the buyer and the seller
// each told the United Nations. Where one of them sent a report and has little or nothing for the other, the figure rests
// on the other's word alone, and the site says so. From UN Comtrade.
//
//   node scripts/fetch-lists.mjs    writes data/sellers-lists.csv and data/buyers-lists.csv
//
// Without a key the UN gives 500 lines at a time, and about a hundred answers in an hour. This asks for some 600, and waits
// when it is told to, so it takes most of a day. The answers are kept in data-raw/, and a run that was stopped goes on
// where it was, from the newest year back.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

/** Whose list it is, the UN's letter for what they sent or got, and where they and the other side stand in a line of BACI. */
const SIDES = [
  { who: "seller", flow: "X", own: 1, other: 2 },
  { who: "buyer", flow: "M", own: 2, other: 1 },
];
/** The most lines in one answer. A full one may have been cut off, so its countries are asked about in two halves. */
const MOST = 500;
/** BACI has more lines than either side does. This many of its own come back as a little under 500. */
const PACK = 600;
/** The two columns: the list has less than this share of BACI's dollars. What is under a tenth is only in the second. */
const [HALF, TENTH] = [1 / 2, 1 / 10];
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const read = (file) => readFileSync(`data/${file}`, "utf8").trim().split("\n").slice(1).map((line) => line.split(","));

/** What these countries list in this year: [country, the other side, dollars]. The other side 0 is the world as a whole. */
async function ask({ who, flow }, year, countries) {
  const file = `data-raw/${who}s/${year}-${countries[0]}-${countries.length}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=6309&flowCode=${flow}&partner2Code=0&customsCode=C00&motCode=0&period=${year}&reporterCode=${countries.join(",")}`;
  let answer;
  for (let tries = 1; tries <= 10 && !answer; tries++) {
    const reply = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
    // An answer that stops halfway is none.
    answer = reply?.ok ? await reply.json().catch(() => undefined) : undefined;
    if (!answer) {
      // Once the hour's answers are used up, the UN says how many seconds are left of it.
      const wait = Number(reply?.headers.get("retry-after")) || tries * 3;
      if (wait > 60) console.log(`${year}: waiting ${Math.ceil(wait / 60)} minutes, as the UN asks`);
      await rest(wait + 1);
    }
  }
  if (!answer) throw new Error(`The UN did not answer for ${year}. Run this again later, and it goes on from there.`);
  await rest(2);
  let lines = answer.data.map((row) => [row.reporterCode, row.partnerCode, row.primaryValue]);
  if (lines.length >= MOST) {
    if (countries.length < 2) throw new Error(`The ${who} ${countries[0]} has too many lines in ${year}`);
    const half = countries.length >> 1;
    lines = [...(await ask({ who, flow }, year, countries.slice(0, half))), ...(await ask({ who, flow }, year, countries.slice(half)))];
  }
  writeFileSync(file, JSON.stringify(lines));
  return lines;
}

const codes = new Map(read("baci-countries.csv").map((cells) => [Number(cells[0]), cells.at(-1)]));
const inTime = new Map(read("trade-reports.csv").map(([iso, years]) => [iso, new Set(years.split(" ").flatMap((run) => {
  const [first, last = first] = run.split("-").map(Number);
  return Array.from({ length: last - first + 1 }, (_, n) => first + n);
}))]));
const flows = Map.groupBy(read("used-clothing-flows.csv").map((cells) => cells.map(Number)), ([year]) => year);

for (const side of SIDES) {
  mkdirSync(`data-raw/${side.who}s`, { recursive: true });
  const written = [];
  for (const year of [...flows.keys()].sort((a, b) => b - a)) {
    // BACI also has places that sent nothing in time. Those are in data/trade-reports.csv already.
    const routes = flows.get(year).filter((line) => inTime.get(codes.get(line[side.own]))?.has(year));
    const packs = [];
    for (const [country, { length }] of [...Map.groupBy(routes, (line) => line[side.own])].sort((a, b) => b[1].length - a[1].length)) {
      const pack = packs.find((p) => p.lines + length <= PACK);
      if (pack) [pack.lines, pack.countries] = [pack.lines + length, [...pack.countries, country]];
      else packs.push({ lines: length, countries: [country] });
    }
    const list = new Map();
    for (const { countries } of packs) {
      for (const [country, other, dollars] of await ask(side, year, countries)) list.set(`${country}-${other}`, (list.get(`${country}-${other}`) ?? 0) + dollars);
    }
    let [all, missing] = [0, 0];
    for (const [country, lines] of Map.groupBy(routes, (line) => line[side.own])) {
      const under = { half: [], tenth: [] };
      for (const line of lines) {
        const [other, thousands] = [line[side.other], line[3]];
        const listed = (list.get(`${country}-${other}`) ?? 0) / 1000;
        all += thousands;
        if (listed >= HALF * thousands) continue;
        missing += thousands;
        under[listed < TENTH * thousands ? "tenth" : "half"].push(codes.get(other));
      }
      if (under.half.length + under.tenth.length) written.push([year, codes.get(country), under.half.sort().join(" "), under.tenth.sort().join(" ")].join(","));
    }
    writeFileSync(`data/${side.who}s-lists.csv`, `year,${side.who},under_half,under_a_tenth\n${written.toSorted().join("\n")}\n`);
    console.log(year, `${packs.length} packs,`, `${Math.round((100 * missing) / all)}% of the dollars are not on the ${side.who}'s list`);
  }
}
