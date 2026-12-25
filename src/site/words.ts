// The sentence at the top of the page. Written by rule from the data, so it can never disagree with the drawing.
import type { Odd } from "./doubts.ts";
import type { Side } from "./link.ts";
import { amount, percent, share, type Unit } from "./numbers.ts";
import { ownWords, type Own } from "./own.ts";
import { LAST_FINAL_YEAR, startSentence, type Missing } from "./places.ts";

export type Facts = {
  /** As it reads inside a sentence: "Rwanda", "the United States". */
  name: string;
  side: Side;
  unit: Unit;
  /** One year, or the earlier and the later of two. */
  years: number[];
  /** Every year in the data: what the place traded on this side, and on the other. */
  history: { year: number; amount: number; other: number }[];
  /** The largest partner in the later year, its share, and whether its weight is an estimate. */
  top?: { name: string; share: number; guessed?: boolean };
  /** What the records leave out, and in which years. The sentence never rests on those. */
  missing?: Pick<Missing, "years" | "what">;
  /** How much of the tonnes are estimates, by year (`Yearly.estimated`). */
  estimated?: Record<number, number>;
  /** Years that stand out from both the year before and the year after. */
  odd?: Odd[];
  /** What its own customs counted, where that is far from these totals. */
  own?: Own[];
  /** The place was counted under another name up to this year. */
  countedIn?: { until: number; name: string };
  /** Since this year, most of what it bought went on to another country. */
  sentOn?: { since: number; to: string };
};

const VERBS = { buys: { past: "bought", ing: "buying" }, ships: { past: "shipped", ing: "shipping" } };
const SMALL = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** "the year before", "two years before", "in 1995". */
function when(year: number, from: number): string {
  const gap = from - year;
  if (gap === 1) return "the year before";
  return SMALL[gap] ? `${SMALL[gap]} years before` : `in ${year}`;
}

/** The change in words: "about half what it bought at its 2015 peak", "38% more than in 1995". The world has no `past`. */
function change(before: number, after: number, time: string, past?: string): string {
  const ratio = after / before;
  const near = (target: number, by: number) => Math.abs(ratio - target) <= by;
  const it = past ? ` what it ${past} ${time}` : ` as much as ${time}`;
  const of = past ? " of" : "";
  if (near(1, 0.03)) return `about the same as ${time}`;
  if (near(0.5, 0.04)) return `about half${it}`;
  if (near(1 / 3, 0.025)) return `about a third${of}${it}`;
  if (near(0.25, 0.015)) return `about a quarter${of}${it}`;
  if (near(2, 0.1)) return `about twice${it}`;
  if (ratio > 2) return `${ratio < 9.95 ? +ratio.toFixed(1) : Math.round(ratio).toLocaleString("en-US")} times${it}`;
  if (ratio > 1) return `${Math.round((ratio - 1) * 100)}% more than ${time}`;
  return `${percent(1 - ratio)} less than ${time}`.replace(/^>/, "over ");
}

/** "more than half", "85%". */
function part(share: number): string {
  if (share >= 0.995) return "all";
  if (share >= 0.9) return "nearly all";
  if (share > 0.52 && share < 0.6) return "more than half";
  if (share >= 0.48 && share <= 0.52) return "about half";
  if (Math.abs(share - 1 / 3) < 0.015) return "about a third";
  return percent(share);
}
/** "3.6 times", or "22% of" for less than all of it. */
export const times = (x: number): string => (x < 1 ? `${share(x)} of` : `${x < 9.95 ? +x.toFixed(1) : Math.round(x).toLocaleString("en-US")} times`);

const list = (years: number[]) => years.join(" and ");
/** The newest year is never named without its warning. */
const said = (year: number) => (year > LAST_FINAL_YEAR ? `${year} (not final)` : String(year));

export function sentence(facts: Facts): string {
  const { name, side, unit, history, top, missing, estimated = {}, odd = [], own = [], countedIn, sentOn } = facts;
  const without = missing?.years ?? [];
  const years = [...new Set(facts.years)].sort((a, b) => a - b); // a year against itself is just that year
  const last = years.at(-1)!;
  const first = years[0]!;
  const { past, ing } = VERBS[side];
  const at = (year: number) => history.find((h) => h.year === year) ?? { year, amount: 0, other: 0 };
  const now = at(last).amount;

  /** The newest year that is final and complete: where things ended up. */
  const sound = history.filter((h) => h.year <= LAST_FINAL_YEAR && !without.includes(h.year)).at(-1);
  const under = countedIn && first <= countedIn.until ? ` Until ${countedIn.until} it was counted in ${countedIn.name}.` : "";

  /** "Bought" sounds like "wore", so say when it was not. Two years are always followed up to the newest sound one. */
  const onward = sentOn && side === "buys" && Math.max(last, years.length > 1 ? (sound?.year ?? 0) : 0) >= sentOn.since
    ? ` By ${name}’s own records, most of it has gone on to ${sentOn.to} since ${sentOn.since}.`
    : "";
  const total = (year: number) => (years.length > 1 ? `the ${year} total` : "the total");
  /** "31% of it to Pakistan", and an estimate for 31% of the total: that is one fact, not two. */
  const guessedTop = years.length === 1 && top?.guessed && (estimated[last] ?? 0) < top.share + 0.02;
  const guessed = years.filter((y) => estimated[y] && at(y).amount > 0).map((y) => `${part(estimated[y]!)} of ${total(y)}`);
  const strange = odd
    .filter((o) => years.includes(o.year))
    .map((o) => ` ${startSentence(total(o.year))} is ${times(o.before)} the year before’s and ${times(o.after)} the year after’s, so it may be a mistake in the records.`);
  /** What to keep in mind about the years on the page. */
  const care = [
    guessedTop ? " The weight of that part is an estimate from the price." : guessed.length ? ` For ${guessed.join(" and ")}, the weight is an estimate from the price.` : "",
    ...strange,
    own.length ? ` ${ownWords(name, side, unit, own, years)}` : "",
  ].join("");
  /** The newest sound year ends the sentence, also when much of it is an estimate. */
  const rough = sound && estimated[sound.year] ? `, ${part(estimated[sound.year]!)} of it estimated` : "";

  const unsure = years.filter((y) => without.includes(y));
  if (unsure.length) {
    const start = `World trade records for ${list(unsure)} leave out ${missing!.what}.`;
    return sound ? `${start} The last year without that gap is ${sound.year}, with ${amount(sound.amount, unit)}${rough}.${onward}` : start;
  }

  const recorded = years.filter((y) => at(y).amount > 0);
  if (!recorded.length) {
    const none = `There is no record of ${name} ${ing} used clothing in ${years.join(" or ")}.`;
    if (under) return none + under;
    if (at(last).other > 0) return `${none} It ${VERBS[side === "buys" ? "ships" : "buys"].past} ${amount(at(last).other, unit)} that year.`;
    const known = history.filter((h) => h.amount > 0);
    const near = known.filter((h) => h.year < first).at(-1) ?? known[0];
    if (!near) return `There is no record of ${name} ${ing} used clothing in any year since ${history[0]?.year}.`;
    return `${none} The ${near.year < first ? "last" : "first"} record is from ${near.year}: ${amount(near.amount, unit)}.`;
  }
  if (recorded.length < years.length) {
    if (recorded[0] === last) {
      return `${startSentence(name)} ${past} ${amount(now, unit)} of used clothing in ${said(last)}. There is no record of any in ${first}.${care}${under}`;
    }
    return `There is no record of ${name} ${ing} used clothing in ${last}. In ${first} it ${past} ${amount(at(first).amount, unit)}.${care}`;
  }

  const opening = `${startSentence(name)} ${past} ${amount(now, unit)} of used clothing in ${said(last)}`;
  if (years.length === 1) {
    if (!top) return `${opening}.${care}${onward}`;
    if (top.share >= 0.3) return `${opening}, ${part(top.share)} of it ${side === "buys" ? "shipped from" : "to"} ${top.name}.${care}${onward}`;
    return `${opening}. The largest ${side === "buys" ? "supplier" : "buyer"} was ${top.name}, with ${percent(top.share)}.${care}${onward}`;
  }

  const was = at(first).amount;
  // Below about ten tonnes a percentage sounds like news when it is one crate more or less.
  const tiny = Math.min(was, now) < (unit === "tonnes" ? 10 : 10_000);
  const compared = tiny
    ? `${now > was ? "up" : "down"} from ${amount(was, unit)} ${when(first, last)}`
    : change(was, now, peak() ? `at its ${first} peak` : when(first, last), past);
  return `${opening}, ${compared}.${since()}${care}${onward}`;

  /** A fall looks larger when it starts from an odd year: the highest of all, and well above the three before it. */
  function peak(): boolean {
    if (estimated[first] || odd.some((o) => o.year === first) || own.some((o) => o.year === first)) return false;
    const rest = history.filter((h) => h.year !== first && !without.includes(h.year));
    const three = rest.filter((h) => h.year < first).slice(-3).map((h) => h.amount);
    if (three.length < 3 || Math.min(...three) === 0) return false;
    return now < was * 0.9 && rest.every((h) => h.amount < was) && was > 1.25 * (three.reduce((a, b) => a + b) / 3);
  }

  /** Two years alone can mislead, so say where things stand now. "Back" is for a level it has been at before. */
  function since(): string {
    if (!sound || sound.year <= last) return "";
    const then = sound.amount;
    if (then === 0) return ` There is no record of any in ${sound.year}.`;
    const before = history.filter((h) => h.year <= last && h.amount > 0 && !without.includes(h.year) && !odd.some((o) => o.year === h.year)).map((h) => h.amount);
    const cameBack = now < was * 0.9 && then >= was * 0.9 && then <= Math.max(...before) * 1.1;
    if (now > was * 1.1 && then <= was * 1.1) {
      return ` By ${sound.year} it was ${then >= Math.min(...before) * 0.9 ? "back" : "down"} to ${amount(then, unit)}${rough}.`;
    }
    return ` By ${sound.year} it was ${cameBack ? "back to" : ing} ${amount(then, unit)}${rough}.`;
  }
}

/** The world has no buyers and sellers of its own, so its sentence counts what crossed a border. */
export function worldSentence(facts: Pick<Facts, "unit" | "years" | "history" | "top">): string {
  const { unit, history, top } = facts;
  const years = [...new Set(facts.years)].sort((a, b) => a - b);
  const last = years.at(-1)!;
  const at = (year: number) => history.find((h) => h.year === year)?.amount ?? 0;
  const opening = `${amount(at(last), unit)} of used clothing crossed a border in ${said(last)}`;
  if (years.length === 1) return top ? `${opening}, ${part(top.share)} of it shipped from ${top.name}.` : `${opening}.`;
  const compared = change(at(years[0]!), at(last), when(years[0]!, last));
  const now = last < LAST_FINAL_YEAR ? ` By ${LAST_FINAL_YEAR} it was ${amount(at(LAST_FINAL_YEAR), unit)}.` : "";
  return `${opening}, ${compared}.${now}`;
}
