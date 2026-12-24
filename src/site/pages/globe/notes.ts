// What to know about the records of the place on the page. It stands under its bales.
import { noReport } from "../../../model/notes.ts";
import type { Atlas } from "../../data.ts";
import type { PlaceFacts } from "../../facts.ts";
import { banOnPaper, countedIn, missingFrom, missingNote, nameInSentence, oneSided } from "../../places.ts";
import { NAMED } from "../../rows.ts";

/** `at` is not there for the world. */
export function notesOn(atlas: Atlas, place: string, years: number[], at?: PlaceFacts): string[] {
  const missing = missingFrom(place, at?.side);
  const incomplete = missing && years.some((y) => missing.years.includes(y));
  const name = at ? nameInSentence(at.country) : "the world";
  const before = countedIn(place);
  return [
    // The sentence has said what is missing if one of the years on the page is without it.
    incomplete ? missing.more : missingNote(place, at?.side),
    at && !incomplete ? noReport(name, at.country.unreported, years, at.side) : undefined,
    at?.side === "buys" ? unconfirmed(name, at) : undefined,
    before && `Until ${before.until}, ${name} was counted in ${nameInSentence(atlas.byId.get(before.as)!)}.`,
    oneSided(place, at?.side),
    at?.side === "buys" ? banOnPaper(at.country, at.totals.some((t) => t > 0)) : undefined,
  ].filter((note) => note !== undefined);
}

/** A large supplier without a report of its own can be a slip of the buyer's customs, as Anguilla, a small island, may be for Chile. */
function unconfirmed(name: string, { partners, years }: PlaceFacts): string | undefined {
  const year = years.at(-1)!;
  const silent = partners.slice(0, NAMED).filter((p) => p.amounts.at(-1)! > 0 && p.country.unreported?.includes(year)).map((p) => nameInSentence(p.country));
  if (!silent.length) return undefined;
  const one = silent.length === 1;
  const names = one ? silent[0]! : `${silent.slice(0, -1).join(", ")} and ${silent.at(-1)}`;
  return `There is no report from ${names} for ${year}. What came from there is only what ${name} wrote down.`;
}
