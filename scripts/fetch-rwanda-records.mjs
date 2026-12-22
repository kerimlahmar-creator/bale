// Rwanda's own customs records of used clothing in and out, from the World Bank's WITS (UN Comtrade).
//
//   node scripts/fetch-rwanda-records.mjs    writes data/rwanda-own-records.csv
//
// World trade records (BACI) miss most of what Rwanda sent on to DR Congo after 2016. See docs/MODEL.md section 10.3.
import { writeFileSync } from "node:fs";

async function page(year, flow) {
  const url = `https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/${year}/tradeflow/${flow}/partner/ALL/product/630900`;
  const text = (await (await fetch(url, { signal: AbortSignal.timeout(60_000) })).text())
    .replace(/<[^>]*>/g, "|")
    .replace(/&nbsp;/g, "")
    .replace(/\s*\|[\s|]*/g, "|");
  const tonnes = new Map();
  const row = new RegExp(`Worn clothing and other worn articles\\|${year}\\|([^|]+)\\|([\\d,.]+)\\|([\\d,.]+)\\|Kg`, "g");
  for (const [, partner, , kilos] of text.matchAll(row)) tonnes.set(partner.trim(), Number(kilos.replaceAll(",", "")) / 1000);
  if (!tonnes.has("World")) throw new Error(`No total for ${flow} in ${year}`);
  return tonnes;
}

const years = Array.from({ length: 15 }, (_, k) => 2010 + k);
const rows = await Promise.all(
  years.map(async (year) => {
    const [bought, sent] = [await page(year, "Imports"), await page(year, "Exports")];
    return [year, bought.get("World"), sent.get("World"), sent.get("Congo, Dem. Rep.") ?? 0].map((x, k) => (k ? x.toFixed(1) : x));
  }),
);
writeFileSync("data/rwanda-own-records.csv", "year,imports_tonnes,exports_tonnes,to_dr_congo_tonnes\n" + rows.map((r) => r.join(",")).join("\n") + "\n");
console.log(rows.map((r) => r.join("  ")).join("\n"));
