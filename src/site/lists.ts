// What rests on one side's word alone, although the other side sent the United Nations a report of its own. That side's
// list then has less than half of a route's dollars, or next to nothing. That does not say which of the two is right.
import { span } from "./changes.ts";
import type { Partner } from "./data.ts";
import type { Side } from "./link.ts";
import { share } from "./numbers.ts";
import { inARow, nameInSentence, startSentence, whose } from "./places.ts";
import { NAMED } from "./rows.ts";

type Line = Pick<Partner, "amounts" | "unlisted">;
/** From this part of a trade on, it is worth a note. */
const A_LOT = 1 / 10;
/** What `Flows.unlisted` stands for: whose list falls short, and whether it has little or nothing. */
type Lister = "seller" | "buyer";
export const lacks = (mark: number, who: Lister): boolean => (who === "seller" ? mark === 1 || mark === 2 : mark > 2);
const hasLittle = (mark: number) => mark === 2 || mark === 4;

/** "own list for 2017 has", "own lists for 2015 and 2017 have". */
const ownLists = (years: number[], many = years.length > 1) => `own ${many ? "lists" : "list"} for ${span(years)} ${many ? "have" : "has"}`;

/** For one buyer or seller: which of its large partners don't have it on their own lists, and in which of these years. */
export function partnersLists(name: string, side: Side, partners: Partner[], years: number[]): string | undefined {
  const who = side === "buys" ? "seller" : "buyer";
  const totals = years.map((_, k) => partners.reduce((sum, s) => sum + s.amounts[k]!, 0));
  const found = partners.slice(0, NAMED).flatMap(({ country, amounts, unlisted }) => {
    const short = years.filter((_, k) => lacks(unlisted[k]!, who) && amounts[k]! >= A_LOT * totals[k]!);
    return short.length ? [{ name: nameInSentence(country), short, little: short.every((y) => hasLittle(unlisted[years.indexOf(y)]!)) }] : [];
  });
  const [first] = found;
  if (!first) return undefined;
  const any = years.filter((y) => found.some((f) => f.short.includes(y)));
  const same = found.every((f) => f.short.length === any.length);
  const names = found.map((f) => f.name);
  const one = names.length === 1;
  const whoseList = one ? `${whose(first.name)} ${ownLists(any)}` : `the lists of ${inARow(names)} for ${same ? "" : any.length > 2 ? "some or all of " : "one or both of "}${span(any)} have`;
  const [way, moved] = side === "buys" ? ["for", one ? "came from there" : "came from them"] : ["from", one ? "went there" : "went to them"];
  const part = found.every((f) => f.little) ? `little or nothing ${way} ${name}. What ${moved}` : `less than half of what ${moved}. The rest`;
  return startSentence(`${whoseList} ${part} is only what ${name} wrote down.`);
}

/** How much of the trade in `years` is not on the lists of one side. `lines` have an amount for each of `all` the years on the page. */
function partShort(lines: Line[], who: Lister, all: number[], years: number[]): number {
  let [total, short] = [0, 0];
  for (const { amounts, unlisted } of lines) {
    amounts.forEach((amount, k) => {
      if (!years.includes(all[k]!)) return;
      total += amount;
      if (lacks(unlisted[k]!, who)) short += amount;
    });
  }
  return short / total;
}

/** For one buyer or seller: how much of its trade its own lists don't have, in `years`, which can be fewer than are on the page. */
export function ownShare(name: string, side: Side, lines: Line[], all: number[], years = all): string | undefined {
  const [who, others] = side === "buys" ? (["buyer", "sellers"] as const) : (["seller", "buyers"] as const);
  const part = partShort(lines, who, all, years);
  return part >= A_LOT ? `For ${share(part)} of this trade, ${whose(name)} ${ownLists(years)} less than half, or nothing. The rest is only what the ${others} wrote down.` : undefined;
}

/** For several places at once and for the world: how much rests on one side's word, on either side. */
export function bothShares(lines: Line[], years: number[]): string | undefined {
  const [sellers, buyers] = (["seller", "buyer"] as const).map((who) => partShort(lines, who, years, years)) as [number, number];
  const lists = (who: string) => `the ${who}’ ${ownLists(years, true)} less than half, or nothing`;
  if (sellers >= A_LOT && buyers >= A_LOT) return `For ${share(sellers)} of this trade, ${lists("sellers")}, and for another ${share(buyers)} the buyers’ do. The rest is only what the other side wrote down.`;
  if (sellers >= A_LOT) return `For ${share(sellers)} of this trade, ${lists("sellers")}. The rest is only what the buyers wrote down.`;
  return buyers >= A_LOT ? `For ${share(buyers)} of this trade, ${lists("buyers")}. The rest is only what the sellers wrote down.` : undefined;
}

/** For the end of what is said about one route: "49% of the total. China’s own list has little or nothing of it." */
export const besides = (seller: string, buyer: string, mark = 0): string =>
  mark ? `. ${startSentence(whose(lacks(mark, "seller") ? seller : buyer))} own list has ${hasLittle(mark) ? "little or nothing" : "less than half"} of it.` : "";
