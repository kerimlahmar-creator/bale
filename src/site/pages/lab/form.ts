// What the form can do to a scenario. The form has no state of its own: it shows a scenario and changes it with these,
// so the form, the model and the link can never disagree.
import type { DutyRecord } from "../../../data/format.ts";
import { NO_DUTY } from "../../../model/base.ts";
import { NUMBERS } from "../../../model/draws.ts";
import { decode, encode } from "../../../model/scenario.ts";
import type { Change, Duty } from "../../../model/types.ts";
import { groupBy } from "../../../model/group.ts";

export type Duties = Record<string, DutyRecord>;
export type Kind = Change["kind"];
export type Ask = {
  changes: Change[];
  /** How fast buyers walk away when prices rise: `epsilon` in docs/MODEL.md. */
  buyers: number;
};

export const MOST_CHANGES = 3;
/** The slider covers what is left of the range in section 9 once impossible pairs are thrown out. */
export const BUYERS = { low: 0.5, middle: NUMBERS.epsilon.middle, high: 1.6, step: 0.1 };

/** Whose rules, or whose giving, a change is about. */
const SAME_SIDE: Record<Kind, Kind[]> = { duty: ["ban"], ban: ["duty"], exportBan: [], supply: [] };
export const whoOf = (c: Change): string[] => (c.kind === "duty" || c.kind === "ban" ? c.importers : c.exporters);
/** Whose clothes, or which buyers, it is limited to. */
export function partnersOf(c: Change): string[] | "all" {
  const list = c.kind === "exportBan" ? c.importers : c.kind === "supply" ? "all" : c.exporters;
  return typeof list === "string" ? "all" : list;
}

export const plainDuty = ({ percent, perKg, rule }: Duty): Duty => ({ percent, perKg, rule });
export const sameDuty = (a: Duty, b: Duty): boolean =>
  a.percent === b.percent && a.perKg === b.perKg && (a.rule === b.rule || a.percent === 0 || a.perKg === 0);
const inKey = (d: Duty) => `${d.percent}/${d.perKg}/${d.percent && d.perKg ? d.rule : ""}`;

/** The same words for two questions that are the same, whatever the order of their countries. */
const inWords = ({ changes, buyers }: Ask): string => {
  const list = (ids: string[] | string) => (typeof ids === "string" ? ids : ids.toSorted().join());
  const each = changes.map((c) => {
    if (c.kind === "supply") return [c.kind, list(c.exporters), c.factor];
    return [c.kind, list(c.exporters), list(c.importers), c.kind === "duty" ? inKey(c.duty) : ""];
  });
  return JSON.stringify([buyers, each]);
};
export const sameAsk = (a: Ask, b: Ask): boolean => inWords(a) === inWords(b);

export type Today = {
  /** What most of them charge. */
  duty: Duty;
  /** All of them charge it. */
  same: boolean;
  /** How many have no duty on record, which the model counts as zero. */
  unknown: number;
};
export function today(who: string[], duties: Duties): Today {
  const each = who.map((id) => (duties[id] ? plainDuty(duties[id]) : NO_DUTY));
  const kinds = [...groupBy(each, inKey).values()].sort((a, b) => b.length - a.length);
  return { duty: kinds[0]?.[0] ?? NO_DUTY, same: kinds.length < 2, unknown: who.filter((id) => !duties[id]).length };
}

/** Some of them let some suppliers pay less. */
export const haveDeals = (who: string[], duties: Duties): boolean => who.some((id) => Object.keys(duties[id]?.deals ?? {}).length > 0);

/** What every change goes through, so that a link gives back exactly the same thing. */
const tidy = <C extends Change>(change: C, ids: string[]): C => decode(encode({ changes: [change] }), ids).changes[0] as C;

const isTodays = (c: Change, duties: Duties) => c.kind === "duty" && sameDuty(c.duty, today(c.importers, duties).duty);

/** Every change only says today's rules again. */
export const isUnchanged = ({ changes }: Pick<Ask, "changes">, duties: Duties): boolean =>
  changes.every((c) => {
    if (c.kind === "supply") return c.factor === 1;
    if (c.kind !== "duty" || !(c.exporters === "general" || (c.exporters === "all" && !haveDeals(c.importers, duties)))) return false;
    return c.importers.every((id) => sameDuty(c.duty, today([id], duties).duty));
  });

/** Someone else changes the rules. A tariff nobody has touched becomes what they charge today. */
export function setWho(c: Change, who: string[], duties: Duties): Change {
  if (c.kind === "ban") return { ...c, importers: who };
  if (c.kind !== "duty") return { ...c, exporters: who };
  return { ...c, importers: who, duty: isTodays(c, duties) ? today(who, duties).duty : c.duty };
}

export function setPartners(c: Change, partners: string[] | "all"): Change {
  switch (c.kind) {
    case "duty":
      return { ...c, exporters: partners === "all" ? "general" : partners };
    case "ban":
      return { ...c, exporters: partners };
    case "exportBan":
      return { ...c, importers: partners };
    case "supply":
      return c; // someone who gives away more can't choose where it ends up
  }
}

/**
 * What a change starts as when it becomes another kind: today's tariff, or a fifth more given away. `left` is the last
 * one of that kind that the reader had here. Then it is that one again, for those who are picked now.
 */
export function setKind(c: Change, kind: Kind, duties: Duties, left?: Change): Change {
  if (c.kind === kind) return c;
  const who = whoOf(c);
  if (left?.kind === kind) {
    const again = setWho(left, who, duties);
    const [mine, theirs] = [partnersOf(again), partnersOf(c)];
    return String(mine) === String(theirs) || !SAME_SIDE[c.kind].includes(kind) ? again : setPartners(again, theirs);
  }
  const buying = c.kind === "duty" || c.kind === "ban";
  const partners = buying ? partnersOf(c) : "all";
  switch (kind) {
    case "duty":
      return { kind, importers: who, exporters: partners === "all" ? "general" : partners, duty: today(who, duties).duty };
    case "ban":
      return { kind, importers: who, exporters: partners };
    case "exportBan":
      return { kind, exporters: who, importers: "all" };
    case "supply":
      return { kind, exporters: who, factor: 1.2 };
  }
}

export const setDuty = (c: Change, duty: Duty, ids: string[]): Change => (c.kind === "duty" ? tidy({ ...c, duty }, ids) : c);
export const setFactor = (c: Change, factor: number, ids: string[]): Change => (c.kind === "supply" ? tidy({ ...c, factor }, ids) : c);
/** "all" makes suppliers with a trade deal pay the new tariff too. */
export const endDeals = (c: Change, end: boolean): Change => (c.kind === "duty" ? { ...c, exporters: end ? "all" : "general" } : c);

/** A share of the price, or dollars a kilo. A tariff has one of them or both. */
export type Part = "percent" | "perKg";
export const partsOf = ({ percent, perKg }: Duty): Part[] => (perKg > 0 ? (percent > 0 ? ["percent", "perKg"] : ["perKg"]) : ["percent"]);

/**
 * What someone typed, as a number. "1,5" is one and a half, as many countries write it. A comma stands between thousands
 * only where exactly three digits follow it: "1,000", but not "0,125". Nothing if it isn't a number (yet).
 */
export function readNumber(typed: string): number | undefined {
  const text = typed.replace(/\s/g, "").replace("−", "-");
  const plain = /^-?[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(text) ? text.replaceAll(",", "") : text.replace(",", ".");
  const x = /\d/.test(plain) ? Number(plain) : NaN;
  return Number.isFinite(x) ? x : undefined;
}

const cents = (x: number) => +x.toFixed(2);
/**
 * About the same tariff with only one part. `price` is what a kilo costs at the border on average. Of two parts,
 * the higher one stays.
 */
export function inOnePart({ percent, perKg }: Duty, part: Part, price: number | undefined): Duty {
  if (part === "percent") return { percent: Math.max(percent, price ? cents(perKg / price) : 0), perKg: 0, rule: "sum" };
  return { percent: 0, perKg: Math.max(perKg, price ? cents(percent * price) : 0), rule: "sum" };
}
/** Which part of a rule decides what most shipments pay. Neither does if both are added up. */
export function mainPart(duty: Duty, price: number | undefined): Part | undefined {
  const [first, second] = partsOf(duty);
  if (!second) return first;
  if (duty.rule === "sum" || !price) return undefined;
  return duty.percent * price >= duty.perKg ? "percent" : "perKg";
}

/** The same country and today's rules, to start again from. */
export function reset({ changes }: Ask, duties: Duties): Ask {
  const first = changes[0]!;
  const who = whoOf(first);
  const change: Change =
    first.kind === "duty" || first.kind === "ban"
      ? { kind: "duty", importers: who, exporters: "general", duty: today(who, duties).duty }
      : { kind: "supply", exporters: who, factor: 1 };
  return { changes: [change], buyers: BUYERS.middle };
}

/** One more change, about whoever the reader picked. It starts at today's tariff, so no trade moves yet. */
export const addChange = ({ changes, buyers }: Ask, who: string, duties: Duties): Ask => ({
  changes: [...changes, { kind: "duty", importers: [who], exporters: "general", duty: today([who], duties).duty }],
  buyers,
});
