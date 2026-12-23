// What every country charges on used clothes in the policy lab's base years, for public/data/duties.json.
// Section 4 of docs/MODEL.md says what counts as today's duty.
import { readFileSync } from "node:fs";
import type { DutyRecord } from "../src/data/format.ts";
import { members } from "../src/model/eu.ts";

/** The latest base year first, then the nearest others. A record from before 2015 is not used. */
const YEARS = [2023, 2022, 2021, 2024, 2020, 2019, 2018, 2017, 2016, 2015];

/** The cells of one line of a CSV file, in which a cell with commas is in quotes. */
const cells = (line: string) => Array.from(line.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g), (m) => m[1] ?? m[2]!);
const read = (file: string) => readFileSync(`data/${file}`, "utf8").trim().split("\n").slice(1).map(cells);
const share = (percent: number) => +(percent / 100).toFixed(5);

export function presentDuties(ids: string[]): Record<string, DutyRecord> {
  const records = new Map<string, DutyRecord>();
  for (const [id, year, rate, , , , perKilo] of read("duties.csv") as string[][]) {
    const rank = YEARS.indexOf(Number(year));
    const best = records.get(id!);
    // A part per kilo is one the database cannot value, so the rate beside it is not the real duty.
    if (rank < 0 || perKilo !== "0" || (best && YEARS.indexOf(best.year) < rank)) continue;
    records.set(id!, { percent: share(Number(rate)), perKg: 0, rule: "sum", year: Number(year) });
  }
  // Duties per kilo, and levies that come on top of the duty, from laws and lists. No trade deal waives a levy.
  const levies = new Map<string, number>();
  for (const [id, year, percent, perKilo, , perDollar, rule, levy, note] of read("duties-by-hand.csv") as string[][]) {
    levies.set(id!, Number(levy));
    records.set(id!, {
      percent: share(Number(percent)),
      perKg: +(Number(perKilo) / Number(perDollar)).toFixed(3),
      rule: rule === "max" ? "max" : "sum",
      year: Number(year),
      ...(note && { note }),
    });
  }
  const deals = [
    ...read("lab-deals.csv").map(([id, year, , rate, suppliers]) => [id, year, rate, suppliers]),
    ...read("lab-deals-by-hand.csv"), // where the database has none, though a treaty or the country's own list does
  ];
  for (const [id, year, rate, suppliers] of deals as string[][]) {
    const record = records.get(id!);
    const own = Number(rate) + (levies.get(id!) ?? 0);
    // A deal struck when the general duty was higher may not be lower than today's. Next to a duty per kilo, only a
    // deal at zero is sure to be.
    if (!record || (record.perKg > 0 ? own > 0 : share(own) >= record.percent)) continue;
    record.dealsYear = Number(year);
    record.deals = { ...record.deals, ...Object.fromEntries(suppliers!.split(" ").map((s) => [s, share(own)])) };
  }
  for (const [id, note] of read("bans.csv") as string[][]) {
    const record = records.get(id!);
    if (record) record.ban = note!;
  }
  const union = records.get("EU")!;
  const europe = members(2023);
  return Object.fromEntries(
    ids.flatMap((id) => {
      const record = europe.has(id) ? union : records.get(id);
      return record ? [[id, record]] : [];
    }),
  );
}
