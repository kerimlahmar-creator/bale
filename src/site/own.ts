// What a country's own customs counted, where that is far from the totals here (`Yearly.own`). It does not say who is right.
import { gapOf, type Gap } from "../data/own.ts";
import { groupBy } from "../model/group.ts";
import { spans } from "./changes.ts";
import type { Atlas } from "./data.ts";
import type { Side } from "./link.ts";
import { amount, share, type Unit } from "./numbers.ts";
import { inARow, startSentence, whose } from "./places.ts";

export type Own = {
  year: number;
  gap: Gap;
  /** What they counted and the total here, both in dollars where a report has no weight. */
  counted: number;
  here: number;
  unit: Unit;
  /** The dollars are missing too, and not only the weight: then the rest is on the other side's lists alone. */
  alone: boolean;
  /** Or on nobody's: the part of what is here for which that is so. */
  neither?: number;
  /** The dollars agree, so it is the weight that the two sides see differently. */
  weightOnly: boolean;
};

/** Every year in which a country's own total is less than half of the one here, or more than twice as much. */
export function ownTotals({ yearly }: Pick<Atlas, "yearly">, id: string, side: Side, unit: Unit): Own[] {
  const [own, values, weights] = side === "buys" ? [yearly.own.usedIn, yearly.usedInValue, yearly.usedInTonnes] : [yearly.own.usedOut, yearly.usedOutValue, yearly.usedOutTonnes];
  return Object.entries(own[id] ?? {}).flatMap(([key, { value, tonnes, neither }]) => {
    const year = Number(key);
    const at = yearly.years.indexOf(year);
    const money = { counted: value * 1000, here: values[id]![at]! * 1000 };
    const weight = tonnes === undefined ? undefined : { counted: tonnes, here: weights[id]![at]! };
    const inTonnes = unit === "tonnes" && weight;
    const said = inTonnes || money;
    const gap = gapOf(said.counted, said.here);
    if (!gap) return [];
    const short = [money, ...(weight ? [weight] : [])].every(({ counted, here }) => counted < here / 2);
    return [{ year, gap, ...said, unit: inTonnes ? "tonnes" : "dollars", alone: short, ...(short && neither && { neither: neither[inTonnes ? 1 : 0] }), weightOnly: !!inTonnes && !gapOf(money.counted, money.here) } satisfies Own];
  });
}

const PART: Record<Exclude<Gap, "none">, string> = { little: "almost none of", less: "less than half of", more: "more than twice" };
const other = (side: Side) => (side === "buys" ? "sellers" : "buyers");
/** Who has the rest: the other side alone, or for a part of it nobody. */
const restOf = ({ alone, neither }: Own, side: Side, rest: string): string =>
  !alone ? "" : neither ? ` For ${share(neither)} of this trade, the lists of the ${other(side)} don’t have half of it either.` : ` ${rest} is only what the ${other(side)} wrote down.`;
/** In groups that one sentence can cover, in the order of their first year. */
const alike = (found: Own[], by: (o: Own) => unknown[]) => [...groupBy(found, (o) => by(o).join()).values()];

/** For the sentence about a place: "Angola’s own customs counted 93,139 tonnes, less than half of that." `years` are all those it is about. */
export function ownWords(name: string, side: Side, unit: Unit, found: Own[], years: number[]): string {
  const several = years.length > 1;
  return alike(found, (o) => [o.gap, o.unit, o.alone, o.neither])
    .map((list) => {
      const [first] = list as [Own];
      const { gap, unit: said } = first;
      const customs = `${startSentence(whose(name))} own customs counted`;
      const when = (o: Own) => (several ? ` in ${o.year}` : "");
      if (gap === "none" && first.neither) return `${customs} none${when(first)}.${restOf(first, side, "")}`;
      if (gap === "none") {
        const [which, total] = several ? [` in ${spans(list.map((o) => o.year))}`, list.length > 1 ? "both totals are" : "that total is"] : ["", "that is"];
        return `${customs} none${which}, so ${total} only what the ${other(side)} wrote down.`;
      }
      const theirs = inARow(list.map((o) => `${amount(o.counted, o.unit)}${when(o)}`));
      const those = said !== unit ? `the ${inARow(list.map((o) => amount(o.here, o.unit)))} here` : several ? `the total${list.length > 1 ? "s" : ""} here` : "that";
      return `${customs} ${theirs}, ${PART[gap]} ${those}.${restOf(first, side, "The rest")}`;
    })
    .join(" ");
}

/** For the policy lab, which starts from the average of a few years: "Nigeria’s own customs have almost none of what the model starts from in 2021 to 2023. The rest …" */
export const ownStart = (name: string, side: Side, found: Own[], what = "the model starts from"): string[] =>
  alike(found, (o) => [o.gap, o.alone, o.neither]).map((list) => {
    const [first] = list as [Own];
    const [part, rest] = first.gap === "none" ? ["none of", "It"] : [PART[first.gap], "The rest"];
    return `${startSentence(whose(name))} own customs have ${part} what ${what} in ${spans(list.map((o) => o.year))}.${restOf(first, side, rest)}`;
  });

/** Under a list of countries that the model has buying more, or less: how far to trust the ones that it starts too high or too low. */
export function ownBehind(list: { name: string; own: Own[] }[]): string[] {
  return (["less", "more"] as const).flatMap((way) => {
    const found = list.flatMap(({ name, own }) => {
      const years = own.filter((o) => (o.gap === "more") === (way === "more")).map((o) => o.year);
      return years.length ? [{ name, years: spans(years) }] : [];
    });
    const [first] = found;
    if (!first) return [];
    const one = found.length === 1;
    const many = found.length > 8;
    const who = one ? `${whose(first.name)} own customs have` : `The own customs of ${many ? `${found.length} of these countries` : inARow(found.map(({ name, years }) => `${name} (${years})`))} have`;
    const start = `${PART[way]} what the model starts from${one ? ` in ${first.years}` : many ? " in one or more of its years" : ""}`;
    return [startSentence(`${who} ${start}, so ${one ? "its number" : "their numbers"} may be too ${way === "more" ? "small" : "large"}.`)];
  });
}
