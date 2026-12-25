// What to know about the records of the place on the page. It stands under its bales.
import { halfReport, noReport } from "../../../model/notes.ts";
import { noList, type Atlas } from "../../data.ts";
import type { PlaceFacts, WorldFacts } from "../../facts.ts";
import { bothShares, ownShare, partnersLists } from "../../lists.ts";
import { banOnPaper, countedIn, inARow, missingFrom, missingNote, nameInSentence, oneSided } from "../../places.ts";
import { NAMED } from "../../rows.ts";

export function notesOn(atlas: Atlas, place: string, years: number[], facts?: PlaceFacts | WorldFacts): string[] {
  const at = facts && "partners" in facts ? facts : undefined;
  const missing = missingFrom(place, at?.side);
  const incomplete = missing && years.some((y) => missing.years.includes(y));
  const name = at ? nameInSentence(at.country) : "the world";
  const before = countedIn(place);
  return [
    // The sentence has said what is missing if one of the years on the page is without it.
    incomplete ? missing.more : undefined,
    at && !incomplete ? noReport(name, at.country.unreported, years, at.side, at.country.late) : undefined,
    at && !incomplete ? halfReport(name, at.country.gaps?.[at.side], years) : undefined,
    ...(at?.side === "buys" ? unconfirmed(name, at) : []),
    ...(facts ? byWhom(name, facts, years) : []),
    // What is about other years comes after what is about these.
    incomplete ? undefined : missingNote(place, at?.side),
    before && `Until ${before.until}, ${name} was counted in ${nameInSentence(atlas.byId.get(before.as)!)}.`,
    oneSided(place, at?.side),
    at?.side === "buys" ? banOnPaper(at.country, at.years.filter((_, k) => at.totals[k]! > 0)) : undefined,
  ].filter((note) => note !== undefined);
}

/** Which of this only one side wrote down, although the other sent a report. */
function byWhom(name: string, facts: PlaceFacts | WorldFacts, years: number[]): (string | undefined)[] {
  if (!("partners" in facts)) return [bothShares(facts.routes, years)];
  const { country, side, partners, own } = facts;
  // The sentence above has said it already of a year that its own customs have less than half of, and of one without a report.
  const others = years.filter((year) => !noList(country, side, year) && !own.some((o) => o.year === year && o.alone));
  return [partnersLists(name, side, partners, years), others.length ? ownShare(name, side, partners, years, others) : undefined];
}

/** A large supplier without a report of its own can be a slip of the buyer's customs, as Anguilla, a small island, may be for Chile. */
function unconfirmed(name: string, { partners, years }: PlaceFacts): string[] {
  const year = years.at(-1)!;
  const large = partners.slice(0, NAMED).filter((p) => p.amounts.at(-1)! > 0).map((p) => p.country);
  const rest = `What came from there is only what ${name} wrote down.`;
  const [silent, half] = [large.filter((c) => c.unreported?.includes(year)), large.filter((c) => c.gaps?.ships?.includes(year))].map((list) => list.map(nameInSentence)) as [string[], string[]];
  return [
    ...(silent.length ? [`World trade records have no report from ${inARow(silent)} for ${year}. ${rest}`] : []),
    ...(half.length ? [`The ${half.length > 1 ? "reports" : "report"} of ${inARow(half)} for ${year} ${half.length > 1 ? "lack this part of what they" : "lacks this part of what it"} shipped. ${rest}`] : []),
  ];
}
