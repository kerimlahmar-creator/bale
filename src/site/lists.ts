// What rests on the buyer's word alone, although the seller sent the United Nations a report of its own. The seller's
// list then has less than half of a route's dollars, or next to nothing. That does not say which of the two is right.
import { span } from "./changes.ts";
import type { Partner } from "./data.ts";
import { share } from "./numbers.ts";
import { nameInSentence, startSentence, whose } from "./places.ts";
import { NAMED } from "./rows.ts";

type Line = Pick<Partner, "amounts" | "unlisted">;
/** From this part of a trade on, it is worth a note. */
const A_LOT = 1 / 10;
const LITTLE = 2;

/** "own list for 2017 has", "own lists for 2015 and 2017 have". */
const ownLists = (years: number[], many = years.length > 1) => `own ${many ? "lists" : "list"} for ${span(years)} ${many ? "have" : "has"}`;

/** For one buyer: which of its large suppliers don't have it on their own lists, and in which of these years. */
export function suppliersLists(buyer: string, suppliers: Partner[], years: number[]): string | undefined {
  const totals = years.map((_, k) => suppliers.reduce((sum, s) => sum + s.amounts[k]!, 0));
  const found = suppliers.slice(0, NAMED).flatMap(({ country, amounts, unlisted }) => {
    const short = years.filter((_, k) => unlisted[k]! > 0 && amounts[k]! >= A_LOT * totals[k]!);
    return short.length ? [{ name: nameInSentence(country), short, little: short.every((y) => unlisted[years.indexOf(y)] === LITTLE) }] : [];
  });
  const [first] = found;
  if (!first) return undefined;
  const any = years.filter((y) => found.some((f) => f.short.includes(y)));
  const same = found.every((f) => f.short.length === any.length);
  const names = found.map((f) => f.name);
  const [whoseList, them] =
    names.length === 1
      ? [`${whose(first.name)} ${ownLists(any)}`, "there"]
      : [`the lists of ${names.slice(0, -1).join(", ")} and ${names.at(-1)} for ${same ? "" : any.length > 2 ? "some or all of " : "one or both of "}${span(any)} have`, "them"];
  const little = found.every((f) => f.little);
  const lacks = little ? `little or nothing for ${buyer}. What came from ${them}` : `less than half of what came from ${them}. The rest`;
  return startSentence(`${whoseList} ${lacks} is only what ${buyer} wrote down.`);
}

export const SELLERS = "the sellers’";
/** For a seller, for several places at once and for the world: how much of the trade it is. `who` is "China’s", or all `SELLERS`. */
export function shareUnlisted(who: string, lines: Line[], years: number[]): string | undefined {
  let [all, short] = [0, 0];
  for (const { amounts, unlisted } of lines) {
    amounts.forEach((amount, k) => {
      all += amount;
      if (unlisted[k]) short += amount;
    });
  }
  if (!(short / all >= A_LOT)) return undefined;
  return `For ${share(short / all)} of this trade, ${who} ${ownLists(years, years.length > 1 || who === SELLERS)} less than half, or nothing. The rest is only what the buyers wrote down.`;
}

/** For the end of what is said about one route: "49% of the total. China’s own list has little or nothing of it." */
export const besides = (seller: string, unlisted = 0): string =>
  unlisted ? `. ${startSentence(whose(seller))} own list has ${unlisted === LITTLE ? "little or nothing" : "less than half"} of it.` : "";
