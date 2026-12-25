// What rests on one side's word alone, although the other side sent the United Nations a report of its own. That side's
// list then has less than half of a route's dollars, or next to nothing. That does not say which of the two is right.
// For the world and for groups, what one side sent no report about is counted too.
import { span } from "./changes.ts";
import type { Partner } from "./data.ts";
import type { Side } from "./link.ts";
import { share } from "./numbers.ts";
import { inARow, nameInSentence, startSentence, whose } from "./places.ts";
import { NAMED } from "./rows.ts";

type Line = Pick<Partner, "amounts" | "unlisted" | "silent">;
/** From this part of a trade on, it is worth a note. */
const A_LOT = 1 / 10;
/** What `Flows.unlisted` stands for: whose list falls short, whether it has little or nothing, and where neither has half. */
type Lister = "seller" | "buyer";
const NEITHER = 5;
export const lacks = (mark: number, who: Lister): boolean => mark === NEITHER || (who === "seller" ? mark === 1 || mark === 2 : mark > 2);
const hasLittle = (mark: number) => mark === 2 || mark === 4;
/** No list has half of it: both fall short, or one does and the other side sent none. Then it is nobody's word. */
const nobodys = ({ unlisted, silent }: Line, k: number): boolean => unlisted[k] === NEITHER || (unlisted[k]! > 0 && Boolean(silent?.[k]));
/** A smaller part than this can't be seen in a share. Then nothing is said about what neither list has. */
const SEEN = 1 / 100;

/** "own list for 2017 has", "own lists for 2015 and 2017 have". */
const ownLists = (years: number[], many = years.length > 1) => `own ${many ? "lists" : "list"} for ${span(years)} ${many ? "have" : "has"}`;

/** For one buyer or seller: which of its large partners don't have it on their own lists, and in which of these years. */
export function partnersLists(name: string, side: Side, partners: Partner[], years: number[]): string | undefined {
  const who = side === "buys" ? "seller" : "buyer";
  const totals = years.map((_, k) => partners.reduce((sum, s) => sum + s.amounts[k]!, 0));
  const large = partners.slice(0, NAMED);
  const inYears = ({ amounts, unlisted }: Partner, is: (mark: number, k: number) => boolean) => years.filter((_, k) => is(unlisted[k]!, k) && amounts[k]! >= A_LOT * totals[k]!);
  const neither = large.flatMap((partner) => {
    const short = inYears(partner, (mark) => mark === NEITHER);
    const came = side === "buys" ? "came from there" : "went there";
    return short.length ? [`Neither ${whose(name)} own list${short.length > 1 ? "s" : ""} for ${span(short)} nor ${whose(nameInSentence(partner.country))} ${short.length > 1 ? "have" : "has"} half of what ${came}.`] : [];
  });
  /** Whose list falls short, where `name` has a list of its own, or where it has none. */
  const found = (none: boolean) => large.flatMap((partner) => {
    const short = inYears(partner, (mark, k) => mark !== NEITHER && lacks(mark, who) && nobodys(partner, k) === none);
    return short.length ? [{ name: nameInSentence(partner.country), short, little: short.every((y) => hasLittle(partner.unlisted[years.indexOf(y)]!)) }] : [];
  });
  return (
    [
      ...shortLists(name, side, found(false), years, `only what ${name} wrote down`),
      // BACI took the lists as they were when it was put together. These are the lists of today.
      ...shortLists(name, side, found(true), years, "on no list now, and may come from an older one"),
      ...neither,
      ...(neither.length ? ["The rest may come from an older list."] : []),
    ].join(" ") || undefined
  );
}

/** What the partners' lists lack, and where that is instead. */
function shortLists(name: string, side: Side, found: { name: string; short: number[]; little: boolean }[], years: number[], where: string): string[] {
  const [first] = found;
  if (!first) return [];
  const any = years.filter((y) => found.some((f) => f.short.includes(y)));
  const same = found.every((f) => f.short.length === any.length);
  const names = found.map((f) => f.name);
  const one = names.length === 1;
  const whoseList = one ? `${whose(first.name)} ${ownLists(any)}` : `the lists of ${inARow(names)} for ${same ? "" : any.length > 2 ? "some or all of " : "one or both of "}${span(any)} have`;
  const [way, moved] = side === "buys" ? ["for", one ? "came from there" : "came from them"] : ["from", one ? "went there" : "went to them"];
  const part = found.every((f) => f.little) ? `little or nothing ${way} ${name}. What ${moved}` : `less than half of what ${moved}. The rest`;
  return [startSentence(`${whoseList} ${part} is ${where}.`)];
}

/** How much of the trade in `years` is `short`. `lines` have an amount for each of `all` the years on the page. */
function partOf(lines: Line[], short: (line: Line, k: number) => boolean | undefined, all: number[], years: number[]): number {
  let [total, part] = [0, 0];
  for (const line of lines) {
    line.amounts.forEach((amount, k) => {
      if (!years.includes(all[k]!)) return;
      total += amount;
      if (short(line, k)) part += amount;
    });
  }
  return part / total;
}

/** For one buyer or seller: how much of its trade its own lists don't have, in `years`, which can be fewer than are on the page. */
export function ownShare(name: string, side: Side, lines: Line[], all: number[], years = all): string | undefined {
  const [who, others] = side === "buys" ? (["buyer", "sellers"] as const) : (["seller", "buyers"] as const);
  const part = partOf(lines, ({ unlisted }, k) => lacks(unlisted[k]!, who), all, years);
  const both = partOf(lines, (line, k) => lacks(line.unlisted[k]!, who) && nobodys(line, k), all, years);
  const rest = both >= SEEN ? `For ${share(both)}, the lists of the ${others} don’t have half of it either.` : `The rest is only what the ${others} wrote down.`;
  return part >= A_LOT ? `For ${share(part)} of this trade, ${whose(name)} ${ownLists(years)} less than half, or nothing. ${rest}` : undefined;
}

/** For several places at once and for the world: how much rests on one side's word, because the other's list falls short or there is none. */
export function bothShares(lines: Line[], years: number[]): string | undefined {
  const part = partOf(lines, ({ unlisted, silent }, k) => unlisted[k]! > 0 || silent?.[k], years, years);
  const both = partOf(lines, nobodys, years, years);
  const [lists, have] = years.length > 1 ? ["lists", "are missing or have"] : ["list", "is missing or has"];
  const rest = both >= SEEN ? `For ${share(both)}, neither side’s list has half.` : "The rest is only what the other side wrote down.";
  return part >= A_LOT ? `For ${share(part)} of this trade, one side’s own ${lists} for ${span(years)} ${have} less than half. ${rest}` : undefined;
}

/** For the end of what is said about one route: "49% of the total. China’s own list has little or nothing of it." */
export const besides = (seller: string, buyer: string, mark = 0): string =>
  mark === NEITHER ? ". Neither side’s own list has half of it." : mark ? `. ${startSentence(whose(lacks(mark, "seller") ? seller : buyer))} own list has ${hasLittle(mark) ? "little or nothing" : "less than half"} of it.` : "";
