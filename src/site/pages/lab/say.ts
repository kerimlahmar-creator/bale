// The lab's sentences, written by rule from the model's answer. The model's numbers get three digits, and the ones on
// record get all of theirs.
import type { Change, Duty, Pair, Range } from "../../../model/types.ts";
import { amount, bare, percent, threeDigits } from "../../numbers.ts";
import { startSentence } from "../../places.ts";
import { partnersOf, whoOf } from "./form.ts";
import type { Side } from "../../link.ts";

export type Told = {
  /** As it reads in a sentence: "Kenya", "the European Union". */
  name: string;
  side: Side;
  tonnes: Pair;
  changes: Change[];
  /** The form still has the rules that the model starts from. */
  unchanged?: boolean;
  /** Something is changed, but no route moves. */
  still?: boolean;
};

/** There is nothing to compare: one bale, no range, and nothing the model has to be trusted with. */
export const isQuiet = ({ unchanged, still, tonnes }: Told): boolean => Boolean(unchanged || still || tonnes.before === 0);

/**
 * What the model starts from: the trade of 2021 to 2023 and the tariffs it happened under. Where the last one on record is from
 * another year, the note under the tariff says which. They are not today's: Uganda has raised its own since.
 */
export const RULES = "the 2023 rules";

const DOES = {
  buys: { will: "buy", does: "buys", did: "bought", none: "buy no used clothes" },
  ships: { will: "ship", does: "ships", did: "shipped", none: "ship no used clothes" },
};
/** Less than this is "hardly". It is far smaller than the doubt about any answer. */
export const HARDLY = 0.01;

/** "61%", "more than 99%". A change is never called nothing or everything when it isn't. */
const part = (share: number) => percent(Math.abs(share)).replace(">", "more than ").replace("<", "less than ");

const number = (x: number) => x.toLocaleString("en-US", { maximumFractionDigits: 6 });
/** "35% of the price or $0.20 a kilo, whichever is higher" */
export function ruleInWords({ percent: share, perKg, rule }: Duty): string {
  const price = `${number(share * 100)}% of the price`;
  const kilo = `${perKg.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 6 })} a kilo`;
  if (!perKg) return share ? price : "no tariff";
  if (!share) return kilo;
  return rule === "max" ? `${price} or ${kilo}, whichever is higher` : `${price} plus ${kilo}`;
}

/** What a tariff per kilo comes to. */
export const ofPrice = (part: number): string => `${part < 0.005 ? "Less than 1%" : `About ${Math.round(part * 100)}%`} of the average price at the border.`;

/** What has changed, as the start of a sentence. */
function opening(changes: Change[]): string {
  const first = changes[0]!;
  if (changes.length > 1) return "With these changes,";
  const all = whoOf(first).length;
  switch (first.kind) {
    case "duty":
      if (!first.duty.percent && !first.duty.perKg) return all > 1 ? "If none of them charged a tariff," : "Without a tariff,";
      return all > 1 ? `If ${all > 2 ? `all ${all}` : "both"} charged this tariff,` : "At this tariff,";
    case "today":
      return `With ${RULES},`;
    case "ban":
      return "With this ban,";
    case "exportBan":
      return "If these shipments stopped,";
    case "supply":
      return `With ${part(first.factor - 1)} ${first.factor > 1 ? "more" : "less"} given away,`;
  }
}

/** "down 61%", "up 18%", "2.4 times as much". */
function compared({ before, after }: Pair): string {
  const ratio = after / before;
  if (ratio >= 2) return `${+ratio.toPrecision(2)} times as much`;
  return `${ratio < 1 ? "down" : "up"} ${part(ratio - 1)}`;
}

const isHardly = ({ before, after }: Pair) => Math.abs(after / before - 1) < HARDLY;

export function headline({ name, side, tonnes, changes, unchanged, still }: Told): string {
  const { will, did, none } = DOES[side];
  const { before, after } = tonnes;
  const Name = startSentence(name);
  if (before === 0) return `${Name} ${did} no used clothes from 2021 to 2023, so the model has nothing to change.`;
  if (unchanged) return `${Name} ${did} ${amount(before, "tonnes")} a year. Nothing is changed yet.`;
  const says = `${opening(changes)} the model says ${name} would`;
  if (still) return `${says} still ${will} ${amount(before, "tonnes")} a year. Nothing changes.`;
  if (after === 0) return `${says} ${none}, instead of ${amount(before, "tonnes")} a year.`;
  if (isHardly(tonnes)) return `${says} ${will} about as much as before, which was ${amount(before, "tonnes")} a year.`;
  const [how, was] = [compared(tonnes), bare(before, "tonnes")];
  return `${says} ${will} ${amount(threeDigits(after), "tonnes")} a year${after < 2 * before ? `, ${how} from ${was}.` : `. That is ${how} as the ${was} before.`}`;
}

/** What fits on one line of a phone 375 px wide, in letters. */
const LINE = 42;
/** The short form that stays at the top of a phone's screen. It says who it is about if there is room for that. */
export function inShort({ name, side, tonnes, unchanged, still }: Omit<Told, "changes">, trusted = true): string {
  const { before, after } = tonnes;
  const model = trusted ? "Model" : "Not to be trusted";
  if (before === 0) return "No trade to change";
  if (unchanged) return `No change yet: ${amount(before, "tonnes")} a year`;
  if (still || isHardly(tonnes)) return `${model}: hardly any change from ${amount(before, "tonnes")}`;
  const much = after === 0 ? `none, down from ${amount(before, "tonnes")}` : `${amount(threeDigits(after), "tonnes")}, ${compared(tonnes)}`;
  const [short, long] = [`${model}: ${much}`, `${model}: ${name} ${DOES[side].does} ${much}`];
  return long.length > LINE ? short : long;
}

/**
 * The question, for the line that stays on top of a phone's screen while the answer is read. It starts with what
 * changes, because the end of a long one is cut off. `nameOf` turns countries into words.
 */
export function askedInShort(changes: Change[], nameOf: (ids: string[]) => string, unchanged = false): string {
  const first = changes[0]!;
  const [who, partners] = [nameOf(whoOf(first)), partnersOf(first)];
  const asItIs = `${startSentence(RULES)} in ${who}`;
  if (unchanged) return asItIs;
  if (changes.length > 1) return `${changes.length} changes`;
  const only = (word: string) => (partners === "all" ? "" : ` ${word} ${nameOf(partners)}`);
  switch (first.kind) {
    case "duty": {
      const free = !first.duty.percent && !first.duty.perKg;
      const rule = ruleInWords(first.duty).replace(" of the price", "").replace(/, whichever.*/, "");
      return `${free ? "No tariff" : `Tariff of ${rule}`} in ${who}${only("on clothes from")}`;
    }
    case "today":
      return asItIs;
    case "ban":
      return `A ban in ${who}${only("on clothes from")}`;
    case "exportBan":
      return `No exports from ${who}${only("to")}`;
    case "supply":
      return `${part(first.factor - 1)} ${first.factor > 1 ? "more" : "less"} from ${who}`;
  }
}

/** "42,600 to 112,000 tonnes". Nothing if every run gives the same answer, as far as three digits tell. */
export function spreadOf({ low, high }: Range): string | undefined {
  const [from, to] = [bare(threeDigits(low), "tonnes"), bare(threeDigits(high), "tonnes")];
  return from === to ? undefined : `${from} to ${amount(threeDigits(high), "tonnes")}`;
}

/**
 * Under the bale. `whose` is told when the reader has set one of the six numbers. The range then takes that guess as
 * exactly right, so it gets narrower without anyone knowing more, and the model's own range stands under it.
 */
export function rangeInWords(range: Range, whose?: "reader" | "model"): string {
  const spread = spreadOf(range);
  const same = range.high - range.low < 0.5 ? "the same answer" : "about the same answer";
  if (!whose) return spread ? `With other plausible numbers: ${spread}.` : `Other plausible numbers give ${same}.`;
  return `${whose === "reader" ? "If your guess is exactly right" : "With the model’s own guesses"}: ${spread ?? same}.`;
}

/** What the two dashed boxes after the second bale say, for those who can't see them, or when they are too narrow for it. */
export function lostInWords({ elsewhere, unshipped }: { elsewhere: number; unshipped: number }, name: string, side: Side): string {
  const all = amount(threeDigits(elsewhere + unshipped), "tonnes");
  const [other, none] = [elsewhere, unshipped].map((x) => bare(threeDigits(x), "tonnes")) as [string, string];
  if (side === "buys") {
    if (!unshipped) return `The ${all} ${name} would no longer buy would all go to other countries.`;
    if (!elsewhere) return `Nobody would ship the ${all} ${name} would no longer buy.`;
    return `Of the ${all} ${name} would no longer buy, ${other} would go to other countries and ${none} would not be shipped.`;
  }
  if (!unshipped) return `Others would ship all of the ${all} ${name} would no longer ship.`;
  if (!elsewhere) return `Nobody would ship the ${all} ${name} would no longer ship.`;
  return `Of the ${all} ${name} would no longer ship, others would ship ${other} and nobody would ship ${none}.`;
}

/** A buyer that someone stopped shipping to gets sentences of its own. `gap` is what it used to get from them. */
export function cutOffLine(name: string, tonnes: Pair, gap: number, range?: Range): string {
  const { before, after } = tonnes;
  if (after === 0) return `${startSentence(name)} would buy none, instead of ${amount(before, "tonnes")} a year.`;
  const spread = range && spreadOf(range);
  const filled = (gap - (before - after)) / gap;
  return [
    `${startSentence(name)} would buy ${amount(threeDigits(after), "tonnes")} a year instead of ${bare(before, "tonnes")}.`,
    ...(spread ? [`With other plausible numbers: ${spread}.`] : []),
    ...(filled > HARDLY ? [`Other sellers would make up ${part(filled)} of the ${amount(gap, "tonnes")} it would lose.`] : []),
  ].join(" ");
}
