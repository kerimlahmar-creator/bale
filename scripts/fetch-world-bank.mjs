// Population and income per person from the World Bank's open data (CC BY 4.0).
//   node scripts/fetch-world-bank.mjs
import { writeFileSync } from "node:fs";

const wanted = { population: "SP.POP.TOTL", gdp_per_person_ppp: "NY.GDP.PCAP.PP.KD", gdp_usd: "NY.GDP.MKTP.CD" };
const get = async (code) => {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=20000&date=1995:2024`;
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${code}: ${reply.status}`);
  const [info, rows] = await reply.json();
  if (info.pages !== 1) throw new Error(`${code}: more than one page`);
  return rows;
};
const table = new Map();
const names = Object.keys(wanted);
const all = await Promise.all(names.map((n) => get(wanted[n])));
all.forEach((rows, n) => {
  for (const r of rows) {
    if (!r.countryiso3code || r.value === null) continue;
    const key = `${r.countryiso3code},${r.date}`;
    if (!table.has(key)) table.set(key, names.map(() => ""));
    table.get(key)[n] = r.value;
  }
});
const lines = [...table].map(([k, v]) => `${k},${v.join(",")}`).sort();
writeFileSync("data/world-bank.csv", `iso3,year,${names.join(",")}\n${lines.join("\n")}\n`);
console.log(`${lines.length} country-years`);
