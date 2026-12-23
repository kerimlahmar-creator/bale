// Rwanda's own customs records of used clothing in and out, month by month, from UN Comtrade.
//
//   node scripts/fetch-rwanda-months.mjs    writes data/rwanda-by-month.csv
//
// Without a key the UN answers for one month at a time, and only a few in a minute, so this takes about 15 minutes. The
// answers are kept in data-raw/, and a run that was stopped goes on where it was. It ends with 2017 because the UN has
// no weight for what went out in June and October 2018.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const KEPT = "data-raw/rwanda-months";
const YEARS = [2014, 2015, 2016, 2017];
const rest = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));

async function ask(period) {
  const url = `https://comtradeapi.un.org/public/v1/preview/C/M/HS?reporterCode=646&period=${period}&cmdCode=6309&flowCode=M,X&partnerCode=0&partner2Code=0&customsCode=C00&motCode=0`;
  for (let tries = 1; tries <= 8; tries++) {
    const answer = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
    if (answer?.ok) return answer.text();
    await rest(tries * 3);
  }
  throw new Error(`The UN did not answer for ${period}. Try again later.`);
}

mkdirSync(KEPT, { recursive: true });
const lines = [];
for (const year of YEARS) {
  for (let month = 1; month <= 12; month++) {
    const period = `${year}${String(month).padStart(2, "0")}`;
    const file = `${KEPT}/${period}.json`;
    if (!existsSync(file)) {
      writeFileSync(file, await ask(period));
      await rest(1.2);
    }
    const { data } = JSON.parse(readFileSync(file, "utf8"));
    const total = (flow) => {
      const rows = data.filter((row) => row.flowCode === flow);
      if (rows.length !== 1 || !(rows[0].netWgt > 0)) throw new Error(`No weight for ${flow} in ${period}`);
      return (rows[0].netWgt / 1000).toFixed(1);
    };
    lines.push([`${year}-${period.slice(4)}`, total("M"), total("X")].join(","));
  }
}
writeFileSync("data/rwanda-by-month.csv", `month,imports_tonnes,exports_tonnes\n${lines.join("\n")}\n`);
console.log(lines.join("\n"));
