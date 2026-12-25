// What the other side wrote down: the used clothes that the sellers say they shipped to Rwanda, and those that DR Congo
// says it got from there. Both from UN Comtrade.
//
//   node scripts/fetch-other-side.mjs    writes data/rwanda-other-side.csv
//
// Without a key the UN answers for one year at a time, and only a few in a minute, so this takes some minutes. The answers
// are kept in data-raw/, and a run that was stopped goes on where it was.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const KEPT = "data-raw/rwanda-other-side";
/** By Rwanda's records China is its largest supplier in 2017, and China's own list for that year has no line for Rwanda. */
const [RWANDA, CONGO, CHINA] = [646, 180, 156];
const YEARS = Array.from({ length: 12 }, (_, n) => 2012 + n);
/** DR Congo has reported to the UN from 2015 to 2023 (data/trade-reports.csv). */
const CONGO_FROM = 2015;
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

async function ask(name, query) {
  const file = `${KEPT}/${name}.json`;
  if (!existsSync(file)) {
    const url = `https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=6309&partner2Code=0&customsCode=C00&motCode=0&${query}`;
    let text;
    for (let tries = 1; tries <= 10 && !text; tries++) {
      const answer = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
      if (answer?.ok) text = await answer.text();
      else await rest(tries * 3);
    }
    if (!text) throw new Error(`The UN did not answer for ${name}. Try again later.`);
    writeFileSync(file, text);
    await rest(2);
  }
  return JSON.parse(readFileSync(file, "utf8")).data;
}

const tonnes = (rows) => rows.reduce((sum, row) => sum + (row.netWgt ?? 0), 0) / 1000;
mkdirSync(KEPT, { recursive: true });
const lines = [];
for (const year of YEARS) {
  // Reporter 0 would be the world as a whole, and 97 is the EU, whose members report for themselves.
  const sellers = (await ask(`to-rwanda-${year}`, `partnerCode=${RWANDA}&period=${year}&flowCode=X`)).filter((row) => row.reporterCode !== 0 && row.reporterCode !== 97);
  const congo = year >= CONGO_FROM ? await ask(`congo-${year}`, `reporterCode=${CONGO}&partnerCode=${RWANDA}&period=${year}&flowCode=M`) : [];
  const china = sellers.filter((row) => row.reporterCode === CHINA);
  const unweighed = sellers.filter((row) => !(row.netWgt > 0)).length;
  lines.push([year, tonnes(sellers).toFixed(1), sellers.length, unweighed, ...[congo, china].map((rows) => (rows.length ? tonnes(rows).toFixed(1) : ""))].join(","));
  console.log(lines.at(-1));
}
writeFileSync("data/rwanda-other-side.csv", `year,sellers_tonnes,sellers,sellers_without_weight,dr_congo_tonnes,china_tonnes\n${lines.join("\n")}\n`);
