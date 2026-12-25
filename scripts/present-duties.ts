// What every country charges on used clothes in the policy lab's base years, for public/data/duties.json.
// Section 4 of docs/MODEL.md says what counts as today's duty.
import type { DutyRecord } from "../src/data/format.ts";
import { members } from "../src/model/eu.ts";
import { rowsOf } from "./csv.ts";

/** The latest base year first, then the nearest others. A record from before 2015 is not used. */
const YEARS = [2023, 2022, 2021, 2024, 2020, 2019, 2018, 2017, 2016, 2015];

const share = (percent: number) => +(percent / 100).toFixed(5);

export function presentDuties(ids: string[]): Record<string, DutyRecord> {
  const records = new Map<string, DutyRecord>();
  for (const [id, year, rate, , , , perKilo] of rowsOf("duties.csv")) {
    const rank = YEARS.indexOf(Number(year));
    const best = records.get(id!);
    // A part per kilo is one the database cannot value, so the rate beside it is not the real duty.
    if (rank < 0 || perKilo !== "0" || (best && YEARS.indexOf(best.year) < rank)) continue;
    records.set(id!, { percent: share(Number(rate)), perKg: 0, rule: "sum", year: Number(year) });
  }
  // What the database leaves out or averages away, from laws and lists. `levies` is the part that no trade deal waives,
  // in points, or "all" where a deal waives nothing.
  const levies = new Map<string, number>();
  for (const [id, year, percent, perKilo, , perDollar, rule, levy, note] of rowsOf("duties-by-hand.csv")) {
    levies.set(id!, levy === "all" ? Infinity : Number(levy));
    records.set(id!, {
      percent: share(Number(percent)),
      perKg: +(Number(perKilo) / Number(perDollar)).toFixed(3),
      rule: rule === "max" ? "max" : "sum",
      year: Number(year),
      ...(levy === "all" && { all: true }),
      ...(note && { note }),
    });
  }
  const deals = [
    ...rowsOf("lab-deals.csv").map(([id, year, , rate, suppliers]) => [id, year, rate, suppliers]),
    ...rowsOf("lab-deals-by-hand.csv"), // where the database has none, though a treaty or the country's own list does
  ];
  for (const [id, year, rate, suppliers] of deals as string[][]) {
    const record = records.get(id!);
    if (!record) continue;
    const own = Number(rate) + (levies.get(id!) ?? 0);
    const names = suppliers!.split(" ");
    // A deal struck when the general duty was higher may not be lower than today's. Next to a duty per kilo, only a
    // deal at zero is sure to be. A later list that puts a supplier at the general duty ends its older deal.
    if (record.perKg > 0 ? own > 0 : share(own) >= record.percent) {
      for (const supplier of names) delete record.deals?.[supplier];
      continue;
    }
    record.dealsYear = Number(year);
    record.deals = { ...record.deals, ...Object.fromEntries(names.map((s) => [s, share(own)])) };
  }
  for (const [id, note] of rowsOf("bans.csv")) {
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
