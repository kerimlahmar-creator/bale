// Asks the United Nations what the customs offices at both ends reported, for every odd weight that the usual price would move
// by 1,000 tonnes or more. Writes data/weights-checked.csv. Section 2 of docs/MODEL.md says how the answers are used.
//
//   node scripts/check-weights.ts
//
// UN Comtrade takes one question at a time and about 20 seconds for each. The answers are kept in data-raw/comtrade-weights/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { judgeWeights, type JudgedFlow } from "../src/data/clean.ts";
import { codes, readFlows } from "./flows.ts";
import { groupBy } from "../src/model/group.ts";

/** Tonnes that the usual price would add or take away. */
const LEAST = 1000;
/** Pairs in one question. An answer holds 500 rows at most, and one for every exporter and importer named. */
const AT_ONCE = 20;
const dir = "data-raw/comtrade-weights";
mkdirSync(dir, { recursive: true });

type Row = { reporterCode: number; partnerCode: number; netWgt: number | null; isNetWgtEstimated: boolean; primaryValue: number };
type Report = { value: number; tonnes: number; how: "weighed" | "estimated" };

const numbers = groupBy([...codes.keys()], (number) => codes.get(number)!.iso3);
const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));

async function ask(year: number, flow: "X" | "M", pairs: JudgedFlow[], part: number): Promise<Row[]> {
  const file = `${dir}/${year}-${flow}-${part}.json`;
  const list = (side: "from" | "to") => [...new Set(pairs.flatMap((f) => numbers.get(f[side])!))].join(",");
  const [reporters, partners] = flow === "X" ? [list("from"), list("to")] : [list("to"), list("from")];
  const address =
    `https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=630900&period=${year}&flowCode=${flow}` +
    `&reporterCode=${reporters}&partnerCode=${partners}&partner2Code=0&motCode=0&customsCode=C00`;
  if (existsSync(file)) {
    const kept = JSON.parse(readFileSync(file, "utf8"));
    if (kept.address === address) return kept.rows;
  }
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const reply = await fetch(address, { signal: AbortSignal.timeout(90_000) });
      if (reply.ok) {
        const { data, error } = await reply.json();
        if (error || !Array.isArray(data) || data.length >= 500) throw new Error(error || "too many rows for one answer");
        writeFileSync(file, JSON.stringify({ address, rows: data }));
        await wait(1);
        return data;
      }
      await wait(Number(reply.headers.get("retry-after")) || 3 * attempt);
    } catch (e) {
      console.log(`${year} ${flow}: ${(e as Error).message}, attempt ${attempt}`);
      await wait(3 * attempt);
    }
  }
  throw new Error(`No answer for ${year} ${flow}. Run this again: the answers so far are kept.`);
}

/** What one office reported about a flow. Less than a tonne says nothing about a weight. */
function reported(rows: Row[], reporter: string, partner: string): Report | undefined {
  const mine = rows.filter((r) => codes.get(`${r.reporterCode}`)?.iso3 === reporter && codes.get(`${r.partnerCode}`)?.iso3 === partner);
  const tonnes = mine.reduce((sum, r) => sum + (r.netWgt ?? 0), 0) / 1000;
  const value = mine.reduce((sum, r) => sum + r.primaryValue, 0) / 1000;
  return tonnes >= 1 ? { value, tonnes, how: mine.some((r) => r.isNetWgtEstimated) ? "estimated" : "weighed" } : undefined;
}

const odd = judgeWeights(readFlows())
  .filter((f) => f.fault === "odd" && Math.abs(f.instead - f.tonnes) >= LEAST)
  .sort((a, b) => a.year - b.year || (`${a.from}${a.to}` < `${b.from}${b.to}` ? -1 : 1));
const years = [...groupBy(odd, (f) => f.year)].reverse();
console.log(`${odd.length} odd weights to ask about, in ${years.length} years`);

const far = (a: number, b: number) => Math.abs(Math.log(a / b));
const rounded = (x: number) => +x.toPrecision(5);
const lines = new Map<JudgedFlow, string>();
const count = new Map<string, number>();
for (const [year, all] of years) {
  for (let part = 0; part * AT_ONCE < all.length; part++) {
    const pairs = all.slice(part * AT_ONCE, (part + 1) * AT_ONCE);
    const [out, into] = [await ask(year, "X", pairs, part), await ask(year, "M", pairs, part)];
    for (const f of pairs) {
      const offices = [reported(out, f.from, f.to), reported(into, f.to, f.from)];
      // The UN fills in a missing weight from the dollars, at a standard price. Nobody weighed that, so it proves nothing.
      const weighed = offices.filter((o) => o?.how === "weighed");
      const behind = weighed.filter((o) => far(o!.tonnes, f.tonnes) <= far(o!.tonnes, f.instead)).length;
      const verdict = behind > 0 && behind === weighed.length ? "keep" : "replace";
      const why = `${verdict}: ${weighed.length} weighed it, ${behind} behind BACI's weight`;
      count.set(why, (count.get(why) ?? 0) + 1);
      const cells = offices.flatMap((o): (string | number)[] => (o ? [rounded(o.value), rounded(o.tonnes), o.how] : ["", "", ""]));
      lines.set(f, [f.year, f.from, f.to, rounded(f.value), rounded(f.tonnes), rounded(f.instead), ...cells, verdict].join(","));
    }
  }
  console.log(year, all.length);
}
const head =
  "year,exporter,importer,baci_kusd,baci_tonnes,tonnes_at_usual_price," +
  "exporter_said_kusd,exporter_said_tonnes,exporter_how,importer_said_kusd,importer_said_tonnes,importer_how,verdict";
writeFileSync("data/weights-checked.csv", [head, ...odd.map((f) => lines.get(f)!)].join("\n") + "\n");
for (const why of [...count.keys()].sort()) console.log(count.get(why), why);
