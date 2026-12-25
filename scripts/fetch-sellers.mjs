// Which shipments are missing from the seller's own list. BACI has one figure for a route, worked out from what the buyer
// and the seller each told the United Nations. Where the seller sent a report and has little or nothing for that buyer,
// the figure rests on the buyer's word alone, and the site says so. From UN Comtrade.
//
//   node scripts/fetch-sellers.mjs    writes data/sellers-lists.csv
//
// Without a key the UN gives 500 lines at a time, and about a hundred answers in an hour. This asks for some 400, and waits
// when it is told to, so it takes an afternoon. The answers are kept in data-raw/, and a run that was stopped goes on where
// it was, from the newest year back.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const KEPT = "data-raw/sellers";
/** The most lines in one answer. A full one may have been cut off, so its sellers are asked about in two halves. */
const MOST = 500;
/** BACI has more lines than the sellers do. This many of its own come back as a little under 500. */
const PACK = 600;
/** The two columns: the seller's list has less than this share of BACI's dollars. What is under a tenth is only in the second. */
const [HALF, TENTH] = [1 / 2, 1 / 10];
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const read = (file) => readFileSync(`data/${file}`, "utf8").trim().split("\n").slice(1).map((line) => line.split(","));

/** What these sellers list in this year: [seller, buyer, dollars]. Buyer 0 is the world as a whole. */
async function ask(year, sellers) {
  const file = `${KEPT}/${year}-${sellers[0]}-${sellers.length}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=6309&flowCode=X&partner2Code=0&customsCode=C00&motCode=0&period=${year}&reporterCode=${sellers.join(",")}`;
  let answer;
  for (let tries = 1; tries <= 10 && !answer; tries++) {
    const reply = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
    if (reply?.ok) answer = await reply.json();
    else {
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
    if (sellers.length < 2) throw new Error(`Seller ${sellers[0]} has too many lines in ${year}`);
    const half = sellers.length >> 1;
    lines = [...(await ask(year, sellers.slice(0, half))), ...(await ask(year, sellers.slice(half)))];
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

mkdirSync(KEPT, { recursive: true });
const written = [];
for (const year of [...flows.keys()].sort((a, b) => b - a)) {
  // BACI also has places that sent nothing in time. Those are in data/trade-reports.csv already.
  const routes = flows.get(year).filter(([, seller]) => inTime.get(codes.get(seller))?.has(year));
  const packs = [];
  for (const [seller, { length }] of [...Map.groupBy(routes, ([, seller]) => seller)].sort((a, b) => b[1].length - a[1].length)) {
    const pack = packs.find((p) => p.lines + length <= PACK);
    if (pack) [pack.lines, pack.sellers] = [pack.lines + length, [...pack.sellers, seller]];
    else packs.push({ lines: length, sellers: [seller] });
  }
  const own = new Map();
  for (const { sellers } of packs) {
    for (const [seller, buyer, dollars] of await ask(year, sellers)) own.set(`${seller}-${buyer}`, (own.get(`${seller}-${buyer}`) ?? 0) + dollars);
  }
  let [all, missing] = [0, 0];
  for (const [seller, list] of Map.groupBy(routes, ([, seller]) => seller)) {
    const under = { half: [], tenth: [] };
    for (const [, , buyer, thousands] of list) {
      const listed = (own.get(`${seller}-${buyer}`) ?? 0) / 1000;
      all += thousands;
      if (listed >= HALF * thousands) continue;
      missing += thousands;
      under[listed < TENTH * thousands ? "tenth" : "half"].push(codes.get(buyer));
    }
    if (under.half.length + under.tenth.length) written.push([year, codes.get(seller), under.half.sort().join(" "), under.tenth.sort().join(" ")].join(","));
  }
  writeFileSync("data/sellers-lists.csv", `year,seller,under_half,under_a_tenth\n${written.toSorted().join("\n")}\n`);
  console.log(year, `${packs.length} packs,`, `${Math.round((100 * missing) / all)}% of the dollars are not on the seller's list`);
}
