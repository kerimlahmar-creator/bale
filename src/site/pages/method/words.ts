// The method page's figures, worked out from the data files, so that the page can't fall behind them.
import type { Yearly } from "../../../data/format.ts";
import type { Row } from "../../../data/scorecard.ts";
import { against, changeFrom, span } from "../../changes.ts";
import { history, type Atlas } from "../../data.ts";
import { oddYears } from "../../doubts.ts";
import { bare, percent } from "../../numbers.ts";
import { LAST_FINAL_YEAR, missingYears, nameInSentence } from "../../places.ts";
import { answer, isScored, list, two } from "../scorecard/words.ts";
import { COMING_IN, YEARS } from "../unctad.ts";

/** The lines of a small CSV file, by the names of its columns. These files have no commas inside a value. */
function linesOf(csv: string): Record<string, string>[] {
  const [names, ...lines] = csv.trim().split(/\r?\n/).map((line) => line.split(","));
  return lines.map((line) => Object.fromEntries(names!.map((name, n) => [name, line[n]!])));
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** data/cleaning-report.csv: how much of the dollars had a weight that was replaced, over all years. */
export function repaired(csv: string): string {
  const years = linesOf(csv).map((y) => ({ dollars: Number(y.value_kusd), share: Number(y.share_of_value_replaced) }));
  return percent(sum(years.map((y) => y.dollars * y.share)) / sum(years.map((y) => y.dollars)));
}

/** data/epsilon.csv: what trade and tariffs themselves say about the first number. The main estimate is the one on logs. */
export function estimated(csv: string): string {
  const main = linesOf(csv).find((e) => e.tariff === "today" && e.method === "logs")!;
  const [value, low, high] = [main.epsilon, main.low, main.high].map((x) => two(Number(x)));
  return `The tariffs and imports of ${main.countries} countries from 1996 to 2023 give ${value}, but anything from ${low} to ${high} would fit them too (the 95% confidence interval).`;
}

/** Fixed before the model ran is not the same as blind. */
export function knownBefore(rows: Row[] = []): string {
  const scored = rows.filter(isScored);
  const seen = scored.filter((r) => r.set === "known").length;
  return seen ? `But for ${seen} of the ${scored.length}, how imports had moved was already known when the list was made.` : "";
}

/** How many tests were taken out later, the scorecard's answer, and why its tests are weak. Only the last, until it has loaded. */
export function tested(rows: Row[] = []): string {
  const sizes = rows.filter(isScored).map((r) => Math.abs(Math.exp(r.model) - 1));
  const other = "trade often moves more than that for other reasons.";
  if (!sizes.length) return `The tests are weak: a tariff should move trade a little, and ${other}`;
  const out = rows.filter((r) => r.takenOut).length;
  const later = out ? `Later, ${out} of the ${out + sizes.length} tests ${out > 1 ? "were" : "was"} taken out, because better sources showed that the change was not what the list said. ` : "";
  return `${later}${answer(rows)} The tests are weak: by the model these changes move trade by ${percent(Math.min(...sizes))} to ${percent(Math.max(...sizes))}, and ${other}`;
}

/** Of the totals marked as possibly a mistake, the one with the most tonnes. */
export function largestOdd(atlas: Atlas): string {
  const found = atlas.countries.flatMap(({ id }) =>
    (["buys", "ships"] as const).flatMap((side) => {
      const all = history(atlas, id, side, "tonnes");
      return oddYears(all, "tonnes", missingYears(id, side)).map(({ year }) => ({ id, side, year, near: [year, year - 1, year + 1].map((y) => all.find((h) => h.year === y)!.amount) }));
    }),
  );
  const { id, side, year, near } = found.reduce((a, b) => (b.near[0]! > a.near[0]! ? b : a));
  const [here, before, after] = near.map((tonnes) => bare(tonnes, "tonnes"));
  return `The largest is what ${nameInSentence(atlas.byId.get(id)!)} ${side === "buys" ? "bought" : "shipped"} in ${year}: ${here} tonnes, against ${before} the year before and ${after} the year after.`;
}

/** How much of the world's trade is not on the seller's own list, or the buyer's, in the last final year and in all of them. */
export function offTheList({ years, unlisted }: Pick<Yearly, "years" | "unlisted">, who: keyof Yearly["unlisted"]): string {
  const final = unlisted[who].filter((_, n) => years[n]! <= LAST_FINAL_YEAR);
  return `${percent(final.at(-1)!)} of the dollars in ${LAST_FINAL_YEAR}, and for ${percent(Math.min(...final))} to ${percent(Math.max(...final))} in every year since ${years[0]}`;
}

/** A total that is off by less than the rule for weights looks for: what Angola bought in 2022, here and by its own customs. */
export function notCaught({ years, usedInTonnes, own }: Pick<Yearly, "years" | "usedInTonnes" | "own">): string {
  const here = usedInTonnes.AGO![years.indexOf(2022)]!;
  return `Angola bought ${bare(here, "tonnes")} tonnes in 2022 by these records, and ${bare(own.usedIn.AGO![2022]!.tonnes!, "tonnes")} by its own customs.`;
}

/** How many of the yearly totals are far from what the country's own customs counted, of those that they could have counted. */
export function apart({ yearly, countries }: Pick<Atlas, "yearly" | "countries">): string {
  const { years, usedInValue, usedInTonnes, usedOutValue, usedOutTonnes, own } = yearly;
  const large = (values?: number[], weights?: number[]) => (n: number) => (values?.[n] ?? 0) >= 1000 || (weights?.[n] ?? 0) >= 1000;
  const all = countries.flatMap(({ id, unreported, late, gaps }) =>
    [{ is: large(usedInValue[id], usedInTonnes[id]), gone: gaps?.buys }, { is: large(usedOutValue[id], usedOutTonnes[id]), gone: gaps?.ships }].map(
      ({ is, gone }) => years.filter((y, n) => is(n) && !gone?.includes(y) && (!unreported?.includes(y) || late?.includes(y))).length,
    ),
  );
  const far = [own.usedIn, own.usedOut].flatMap((side) => Object.values(side).map((found) => Object.keys(found).length));
  return `${percent(sum(far) / sum(all))} of the yearly totals of 1,000 tonnes or $1 million and more`;
}

/** What the policy lab starts from, next to the map that every page links to. */
export function nextToUnctad({ years, usedInTonnes }: Yearly): string {
  const at = YEARS.map((year) => years.indexOf(year));
  const average = (of: (number | null)[]) => sum(at.map((n) => of[n] ?? 0)) / at.length;
  const parts = COMING_IN.map(({ name, id, tonnes }, n) => {
    const ours = id ? average(usedInTonnes[id]!) : sum(Object.values(usedInTonnes).map(average));
    const { much } = against(changeFrom(tonnes, ours));
    return n ? `${much} for ${name}` : `${much} tonnes than that map for ${name}`;
  });
  return `For ${span(YEARS)} Bale has ${list(parts)}.`;
}

/** Of the reports that BACI is without, those that the United Nations has by now. */
export function cameLate({ countries }: Pick<Atlas, "countries">): string {
  const many = sum(countries.map((c) => c.late?.length ?? 0));
  return `${many} of those reports have come since. The page of that country then says so, and what its own customs counted where that is far from the total here.`;
}
