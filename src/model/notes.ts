// What a reader should know beside a result: what a country charges before the change, and why part of a policy does nothing.
// Shared by the command line and the policy lab.
import type { DutyRecord } from "../data/format.ts";
import { describeDuty } from "./scenario.ts";
import type { Base, Change, Scenario } from "./types.ts";

/** Why all or part of a scenario does nothing. The first sentence sounds the same either way. */
export function exceptions(base: Base, { changes }: Scenario): string[] {
  const has = (list: string[] | "all" | "general", n: number) => typeof list === "string" || list.includes(base.ids[n]!);
  const falls = (c: Change, r: number) =>
    has(c.exporters, base.from[r]!) && (c.kind === "supply" || has(c.importers, base.to[r]!));
  let free = false;
  let works = false;
  for (let r = 0; r < base.to.length; r++) {
    for (const change of changes) {
      if (!falls(change, r)) continue;
      if (base.free[r] && change.kind !== "supply") free = true;
      else works = true;
    }
  }
  return [
    ...(free ? ["Goods move freely inside the European Union, so clothes from other members are left out."] : []),
    ...(works ? [] : ["No trade in these years falls under this policy, so nothing changes."]),
  ];
}

/** The duty a scenario starts from. `where` is " in Kenya" when more than one country changes its policy. */
export function dutyOnRecord(duty: (Partial<DutyRecord> & Pick<DutyRecord, "percent" | "perKg" | "rule">) | undefined, where = ""): string {
  if (!duty) return `Duty${where}: not known, so it counts as zero.`;
  const deals = Object.keys(duty.deals ?? {}).length;
  return [
    `Duty${where}${duty.year ? ` in ${duty.year}` : ""}: ${describeDuty(duty).replace(/,$/, "")}.`,
    ...(deals ? [`${deals} ${deals === 1 ? "country has" : "countries have"} a trade deal and may pay less.`] : []),
    ...(duty.ban ? [`On paper: ${duty.ban}`] : []),
  ].join(" ");
}
