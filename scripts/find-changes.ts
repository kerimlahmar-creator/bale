// Set B of docs/MODEL.md section 10.1: every big tariff change on record, found by rule.
//
//   node scripts/find-changes.ts
//
// Reads tariffs and the trade of the three years BEFORE each change. It never looks at what happened afterwards.
// The list in src/model/events/found.json was frozen on December 22, 2026, before any score was seen. This checks that the rules
// still find the same changes, and writes the others to data/changes-left-out.csv.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Yearly } from "../src/data/format.ts";

type Rate = { percent: number; pure: boolean };
type Known = { countries: string[]; effective: string };
export type Found = {
  id: string;
  country: string;
  /** The first year at the new rate. */
  year: number;
  /** Average rates on record in the base years and in the three years from the change, as shares. */
  before: number;
  after: number;
  /** Tonnes a year in the base. The frozen list has those of the day it was made, before the weights were corrected. */
  tonnes: number;
  /** Share of base imports from suppliers with a lower special rate on record. */
  special: number;
};

const FIRST = 1998;
const LAST = 2021;
const STEP = 10;
const STEADY = 5;
const TONNES = 500;

/** The year each country joined the European Union, for those that joined after 1995. */
const JOINED: Record<string, number> = {
  CYP: 2004, CZE: 2004, EST: 2004, HUN: 2004, LVA: 2004, LTU: 2004, MLT: 2004, POL: 2004, SVK: 2004, SVN: 2004,
  BGR: 2007, ROU: 2007, HRV: 2013,
};
/** Members since 1995 or before. They have no tariff of their own. The United Kingdom left at the end of 2020. */
const MEMBERS = "AUT BEL DEU DNK ESP FIN FRA GBR GRC IRL ITA LUX NLD PRT SWE".split(" ");

const lines = (file: string) => readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length;

const rates = new Map<string, Map<number, Rate>>();
for (const [id, year, rate, , , , perKilo] of lines("data/duties.csv")) {
  if (!rates.has(id!)) rates.set(id!, new Map());
  rates.get(id!)!.set(Number(year), { percent: Number(rate), pure: Number(perKilo) === 0 });
}
const yearly: Yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8"));
const inBase = (list: (number | null)[] | undefined, year: number) =>
  list ? mean([3, 2, 1].map((k) => list[yearly.years.indexOf(year - k)] ?? 0)) : 0;

/** For each country and year: the share of base imports from suppliers with a lower special rate. */
const special = new Map(
  existsSync("data/special-rates.csv")
    ? lines("data/special-rates.csv").map(([country, year, , share]) => [`${country} ${year}`, Number(share)])
    : [],
);
const known: Known[] = existsSync("src/model/events/known.json")
  ? JSON.parse(readFileSync("src/model/events/known.json", "utf8")).events
  : [];
const isKnown = (country: string, year: number) =>
  known.some((e) => e.countries.includes(country) && Math.abs(Number(e.effective.slice(0, 4)) - year) <= 3);

/** Rule 9: changes another source contradicts, and countries where a ban or a licence decides, not the price. */
const overruled = new Map(lines("data/changes-overruled.csv").map(([country, year, why]) => [`${country} ${year}`, why!]));

const stop = (why: string): never => {
  throw new Error(why);
};

const found: Found[] = [];
const left: string[] = [];
for (const [country, byYear] of [...rates].sort(([a], [b]) => (a < b ? -1 : 1))) {
  if (country === "EU" || MEMBERS.includes(country)) continue;
  let last = -Infinity;
  for (let year = FIRST; year <= LAST; year++) {
    const old = byYear.get(year - 1);
    const now = byYear.get(year);
    if (!old || !now || Math.abs(now.percent - old.percent) < STEP - 1e-6) continue;
    const up = Math.sign(now.percent - old.percent);
    const on = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, k) => byYear.get(from + k)).filter((r) => r !== undefined);
    const base = on(year - 3, year - 1);
    const after = on(year, year + 2);
    const tonnes = inBase(yearly.usedInTonnes[country], year);
    const share = special.get(`${country} ${year}`);

    const fails =
      [...base, ...after].some((r) => !r.pure) ? "a duty per kilo"
      : base.some((r) => Math.abs(r.percent - old.percent) > STEADY) ? "not steady before"
      : after.some((r) => (r.percent - old.percent) * up < STEADY) ? "did not last"
      : tonnes < TONNES ? "under 500 tonnes"
      : inBase(yearly.usedOutTonnes[country], year) >= tonnes / 2 ? "a hub"
      : JOINED[country] && JOINED[country] >= year - 3 && JOINED[country] <= year + 2 ? "joined the European Union"
      : isKnown(country, year) ? "a known event covers it"
      : overruled.has(`${country} ${year}`) ? overruled.get(`${country} ${year}`)!
      : year - last <= 3 ? "part of an earlier change"
      : share === undefined ? stop(`Nobody has looked up the special rates for ${country} ${year}. See scripts/fetch-special-rates.mjs.`)
      : share >= 0.5 ? "main suppliers have a special rate"
      : "";
    if (fails) {
      left.push([country, year, old.percent, now.percent, Math.round(tonnes), fails].join(","));
      continue;
    }
    last = year;
    found.push({
      id: `${country}-${year}`,
      country,
      year,
      before: +(mean(base.map((r) => r.percent)) / 100).toFixed(4),
      after: +(mean(after.map((r) => r.percent)) / 100).toFixed(4),
      tonnes: Math.round(tonnes),
      special: +share!.toFixed(3),
    });
  }
}
const names = (list: Found[]) => list.map((e) => `${e.id} from ${e.before} to ${e.after}, special ${e.special}`).join("\n");
const frozen: Found[] = JSON.parse(readFileSync("src/model/events/found.json", "utf8"));
if (names(found) !== names(frozen)) throw new Error(`These are not the changes in the frozen list:\n${names(found)}`);
writeFileSync("data/changes-left-out.csv", "iso3,year,old_rate,new_rate,tonnes_before,why\n" + left.join("\n") + "\n");
console.log(`${found.length} changes found, ${left.length} left out`);
for (const e of found) console.log(`${e.country} ${e.year}  ${(e.before * 100).toFixed(1)}% to ${(e.after * 100).toFixed(1)}%  ${e.tonnes} t`);
