// What the page says beside an answer, and only when it applies. Every note is one or two whole sentences.
import type { RwandaRecords } from "../../../data/format.ts";
import { verdict, type Row } from "../../../data/scorecard.ts";
import { LAB_YEARS } from "../../../model/base.ts";
import { dutyOnRecord, noReport } from "../../../model/notes.ts";
import type { Change, Outcome, Pair } from "../../../model/types.ts";
import { against, changeFrom, span } from "../../changes.ts";
import { estimatedShares, history, noList, partners, type Atlas, type Trade } from "../../data.ts";
import { oddYears } from "../../doubts.ts";
import { bothShares, ownShare, partnersLists } from "../../lists.ts";
import { amount, bare, share, threeDigits } from "../../numbers.ts";
import { ownBehind, ownStart, ownTotals } from "../../own.ts";
import { alsoResells, bannedIn, missingYears, nameInSentence, sentOn, startSentence, whose } from "../../places.ts";
import { times } from "../../words.ts";
import { isScored } from "../scorecard/words.ts";
import { closedTo, type Line, type Subject } from "./answer.ts";
import { haveDeals, today, type Duties } from "./form.ts";
import { EU, inARow, UNIONS, type Naming } from "./groups.ts";
import { HARDLY, ruleInWords } from "./say.ts";

/** The model and the command line write for any screen. This is the page's own type, and its own words for the same things. */
export const onPage = (text: string): string =>
  text.replaceAll("'", "’").replaceAll(" per kg", " a kilo").replace(/^Duty/, "Tariff");

const nameOf = ({ byId }: Naming, id: string) => (byId.has(id) ? nameInSentence(byId.get(id)!) : id);

/** Under the tariff: what they charged and in which year, what that rests on, and what is not known. */
export function todayNotes(who: string[], duties: Duties, naming: Naming): string[] {
  const { duty, same, unknown } = today(who, duties);
  if (who.length === 1) {
    const record = duties[who[0]!];
    if (!record) return [`We could not find a tariff for ${nameOf(naming, who[0]!)}, so the model starts from zero.`];
    return [onPage(dutyOnRecord(record)), ...(record.note ? [onPage(record.note)] : [])];
  }
  const missing = unknown ? [`We could not find a tariff for ${unknown} of them, so the model starts from zero there.`] : [];
  // The records are of 2023 or the closest year there is, and nobody has checked them against today's.
  const years = [...new Set(who.flatMap((id) => duties[id]?.year ?? []))].sort();
  if (!years.length) return missing;
  const when = years.length > 1 ? `By records from ${years[0]} to ${years.at(-1)},` : `In ${years[0]}`;
  if (same) return [`${when} ${unknown ? "those on record" : "they"} all charged the same: ${ruleInWords(duty)}.`, ...(haveDeals(who, duties) ? ["Countries with a trade deal may pay less."] : []), ...missing];
  if (who.length > 5) return [`${when} they charged different tariffs. The most common was ${ruleInWords(duty)}.`, ...missing];
  const each = who.filter((id) => duties[id]).map((id) => `${ruleInWords(duties[id]!)} in ${nameOf(naming, id)}`);
  return [`${when} they charged different tariffs: ${inARow(each.map((text) => text.replace(" of the price", "").replace(", whichever is higher", "")))}.`, ...missing];
}

/** What the EU's single market makes of a change that only some of its members make. */
export function unionNote(who: string[], kind: Change["kind"], naming: Naming): string | undefined {
  if (kind === "supply" || kind === "exportBan") return undefined;
  const inside = who.filter((id) => EU.has(id));
  if (!inside.length || inside.length === EU.size) return undefined;
  const free = "EU countries don’t tax each other’s goods. This changes imports from outside the EU.";
  if (kind === "ban") return free;
  return `${free} They also share one tariff, so ${inside.length === 1 ? nameOf(naming, inside[0]!) : "a few of them"} could not change it alone.`;
}

/** Under the answer: outside the EU too, a member of a customs union can't set a tariff by itself. */
export const agreeNotes = (changes: Change[], naming: Naming): string[] =>
  changes.flatMap((c) => (c.kind === "duty" ? UNIONS.flatMap((union) => shared(union, c.importers, naming) ?? []) : []));

/** These unions let a member leave the shared tariff only when the rest agree. */
function shared(union: (typeof UNIONS)[number], who: string[], naming: Naming): string | undefined {
  const inside = who.filter((id) => union.ids.includes(id));
  if (!inside.length || inside.length === union.ids.length) return undefined;
  const names = startSentence(inARow(inside.map((id) => nameOf(naming, id))));
  return [`${names} ${inside.length === 1 ? "shares" : "share"} one tariff with the rest of ${union.said}, which has to agree to an exception.`, ...(union.precedent ? [union.precedent] : [])].join(" ");
}

const listed = (names: string[]) => (names.length > 3 ? `${names.length} of these countries` : inARow(names));

/** Who sent no report of their own in the years that the model starts from. Rwanda's warning already says more than this. */
export function silentNote(ids: string[], naming: Naming): string | undefined {
  const gaps = (id: string) => naming.byId.get(id)?.unreported ?? [];
  const silent = ids.filter((id) => id !== "RWA" && gaps(id).some((year) => LAB_YEARS.includes(year)));
  if (silent.length < 2) return silent[0] && noReport(nameOf(naming, silent[0]), gaps(silent[0]), LAB_YEARS, "buys", naming.byId.get(silent[0])?.late);
  return (
    `World trade records have no report from ${listed(silent.map((id) => nameOf(naming, id)))} themselves for some or all of ${LAB_YEARS[0]} to ${LAB_YEARS.at(-1)}, ` +
    "only what their partners reported, so some of their trade may be missing."
  );
}

/** Members of a group with nothing on record in those years have no row, so the table has fewer countries than the sentence above it. */
export function noRowNote({ ids, side }: Pick<Subject, "ids" | "side">, rows: string[], naming: Naming): string | undefined {
  const without = ids.filter((id) => !rows.includes(id));
  if (!without.length) return undefined;
  const [has, it] = without.length === 1 ? ["has", "it"] : ["have", "they"];
  const names = startSentence(inARow(without.map((id) => nameOf(naming, id))));
  return `${names} ${has} no row: the records have nothing that ${it} ${side === "buys" ? "bought" : "shipped"} from ${LAB_YEARS[0]} to ${LAB_YEARS.at(-1)}.`;
}

/** A tariff so high that new clothes would be cheaper, on some routes or on all of them. */
export function closedNotes(outcome: Outcome, who: string[], naming: Naming): string[] {
  const dear = outcome.pricedOut.filter((id) => who.includes(id)).map((id) => ({ name: nameOf(naming, id), ...closedTo(id, outcome) }));
  const alone = who.length === 1;
  const notes: string[] = [];

  const all = dear.filter((c) => c.closed === c.of).map((c) => c.name);
  if (all.length) {
    const [where, border] = alone ? ["", "the border"] : [` in ${listed(all)}`, all.length > 1 ? "their borders" : "its border"];
    notes.push(`At this tariff, used clothes would cost more than new ones${where}. The model treats ${border} as closed.`);
  }
  const some = dear.filter((c) => c.closed < c.of);
  if (some.length) {
    const each = some.map((c, n) => `${c.closed} of ${alone ? "its" : whose(c.name)} ${c.of}${n ? "" : " suppliers"}`);
    const from = some.length > 3 ? `some suppliers of ${some.length} of these countries` : inARow(each);
    notes.push(`At this tariff, used clothes from ${from} would cost more than new ones. The model treats those routes as closed.`);
  }
  return notes;
}

/** What the trade before the change rests on: weights worked out from the price, and years that stand out from both of their neighbors. */
export function startNotes({ ids, side }: Pick<Subject, "ids" | "side">, atlas: Atlas | undefined, naming: Naming, failed = false): string[] {
  if (failed) return ["The records of each year did not load, so this page can’t say whether the years that the model starts from can be trusted. Reload it to see."];
  if (!atlas) return [];
  let [all, guessed] = [0, 0];
  const odd: string[] = [];
  for (const id of ids) {
    const list = history(atlas, id, side, "tonnes");
    const shares = estimatedShares(atlas, id, side);
    for (const { year, amount } of list.filter((h) => LAB_YEARS.includes(h.year))) {
      all += amount;
      guessed += amount * (shares[year] ?? 0);
    }
    for (const { year, before, after } of oddYears(list, "tonnes", missingYears(id, side)).filter((o) => LAB_YEARS.includes(o.year))) {
      const what = `what ${nameOf(naming, id)} ${side === "buys" ? "bought" : "shipped"} in ${year}`;
      odd.push(`The model starts from the average of ${LAB_YEARS[0]} to ${LAB_YEARS.at(-1)}, and ${what} is ${times(before)} the year before’s total and ${times(after)} the year after’s. It may be a mistake in the records.`);
    }
  }
  // Only years with a quarter or more are in the file, so it can be a little more.
  return [...(guessed / all >= 0.25 ? [`For at least ${share(guessed / all)} of the tonnes that the model starts from here, the weight is an estimate from the price.`] : []), ...odd];
}

/** What a country's own customs counted in the lab's years, where that is far from what the model starts from. */
const ownInLab = (atlas: Pick<Atlas, "yearly">, id: string, side: Subject["side"]) =>
  ownTotals(atlas, id, side, "tonnes").filter((o) => LAB_YEARS.includes(o.year) && !missingYears(id, side).includes(o.year));

/** Which of the trade before the change only one side wrote down, although the other sent a report. `start` is the trade of the lab's years. */
export function listsNotes({ ids, side }: Pick<Subject, "ids" | "side">, start: Trade | undefined, naming: Naming): string[] {
  if (!start) return [];
  const { atlas, years } = start;
  const lines = ids.flatMap((id) => partners(start, id, side, "tonnes"));
  const [id = ""] = ids;
  const name = nameOf(naming, id);
  const own = ids.length > 1 ? [] : ownInLab(atlas, id, side);
  const others = years.filter((year) => !noList(atlas.byId.get(id), side, year) && !own.some((o) => o.year === year && o.alone));
  const notes = ids.length > 1
    ? [bothShares(lines, years)]
    : [partnersLists(name, side, lines, years), ...ownStart(name, side, own), others.length ? ownShare(name, side, lines, years, others) : undefined];
  return notes.filter((note) => note !== undefined);
}

/** Of the countries that buy more or less than before: those whose own customs have far less, or far more, than the model starts from. */
export const startsApart = (ids: string[], atlas: Pick<Atlas, "yearly"> | undefined, naming: Naming): string[] =>
  atlas ? ownBehind(ids.map((id) => ({ name: nameOf(naming, id), own: ownInLab(atlas, id, "buys") }))) : [];

/** Places that buy to sell. The model takes what they buy as worn there. `cut` are the buyers that someone stops shipping to. */
export function resellNotes(outcome: Outcome, ids: string[], cut: string[], naming: Naming): string[] {
  const world = outcome.worldTonnes.before;
  const those = (who: string[]) => {
    const found = who.flatMap((id) => {
      const bought = outcome.importers.find((c) => c.id === id)?.tonnes.before ?? 0;
      const shipped = outcome.exporters.find((c) => c.id === id)?.tonnes.before ?? 0;
      return alsoResells(bought, shipped, world) ? [{ id, bought, shipped }] : [];
    });
    const first = found[0];
    if (!first) return undefined;
    if (who.length === 1) return { alone: true, note: `${startSentence(nameOf(naming, first.id))} also resells: it bought ${amount(first.bought, "tonnes")} a year and shipped ${amount(first.shipped, "tonnes")}.` };
    const names = found.length > 4 ? `${found.length} of these countries` : inARow(found.map((c) => nameOf(naming, c.id)));
    return { alone: found.length === 1, note: `${startSentence(names)} also ${found.length === 1 ? "resells" : "resell"}.` };
  };
  const [mine, theirs] = [those(ids), those(cut)];
  const rest = "The model does not know that a place can buy to sell. It treats everything bought as worn there";
  if (!theirs) return mine ? [`${mine.note} ${rest}.`] : [];
  const [its, sells] = theirs.alone ? ["its", "it sells"] : ["their", "they sell"];
  return [`${theirs.note} ${rest}, so a part of ${its} loss may fall on the countries that ${sells} to.`, ...(mine ? [mine.note] : [])];
}

/** Resellers among the countries that would buy more. The model doesn't see that those who sell less also need less. */
export function hubsNote(ids: string[], outcome: Outcome, naming: Naming): string | undefined {
  const world = outcome.worldTonnes.before;
  const found = ids.flatMap((id) => {
    const bought = outcome.importers.find((c) => c.id === id)?.tonnes.before ?? 0;
    const sold = outcome.exporters.find((c) => c.id === id)?.tonnes;
    const lost = sold ? sold.before - sold.after : 0;
    return sold && lost > 0 && alsoResells(bought, sold.before, world) ? [{ id, lost }] : [];
  });
  if (!found.length) return undefined;
  const named = found.slice(0, 3);
  const [resell, sell, buy] = named.length === 1 ? ["resells", "it sells", "it"] : ["resell", "they sell", "they"];
  return (
    `${startSentence(inARow(named.map((c) => nameOf(naming, c.id))))} also ${resell}. In this answer ${sell} ${inARow(named.map((c) => bare(threeDigits(c.lost), "tonnes")))} tonnes less a year. ` +
    `The model does not see that ${buy} would then need less, so don’t count on ${named.length === 1 ? "it" : "them"} buying more.`
  );
}

/** How much of a group's total never leaves the group. */
export function insideNote({ ids, tonnes }: Subject, outcome: Outcome): string | undefined {
  if (ids.length < 2 || !tonnes.before) return undefined;
  const mine = new Set(ids);
  const within = outcome.routes.reduce((sum, r) => sum + (mine.has(r.from) && mine.has(r.to) ? r.tonnes.before : 0), 0) / tonnes.before;
  return within > 0.01 ? `Before, ${share(within)} of this was trade between them.` : undefined;
}

/** One tariff for several countries can be a rise for some of them and a cut for others. Their answers then hide each other. */
export function mixedNote(changes: Change[], { ids, side }: Pick<Subject, "ids" | "side">, { importers, tariffs }: Pick<Outcome, "importers" | "tariffs">): string | undefined {
  if (side !== "buys" || ids.length < 2 || !changes.some((c) => c.kind === "duty")) return undefined;
  const mine = importers.filter((c) => ids.includes(c.id));
  // Not what they pay in the end: that also moves when trade goes to partners with a deal, or comes back from them.
  const rise = ({ id }: { id: string }) => tariffs[id]!.after - tariffs[id]!.before;
  const less = mine.filter((c) => rise(c) < -1e-6);
  const rest = mine.filter((c) => !less.includes(c));
  if (!less.length || !rest.some((c) => rise(c) > 1e-6)) return undefined;
  // Those that buy next to nothing hide nothing.
  const bought = (list: typeof mine) => list.reduce((sum, c) => sum + c.tonnes.before, 0);
  if (bought(less) < 0.01 * bought(mine)) return undefined;
  const buying = (list: typeof mine) => {
    const change = list.reduce((sum, c) => sum + c.tonnes.after - c.tonnes.before, 0);
    return `buying ${amount(threeDigits(Math.abs(change)), "tonnes")} ${change < 0 ? "less" : "more"}`;
  };
  const [some, they] = less.length === 1 ? ["one", "it"] : [less.length, "them"];
  return `For ${some} of these countries this is a cut. The model has ${they} ${buying(less)} a year, and the ${rest.length === 1 ? "other" : "others"} ${buying(rest)}.`;
}

const mix = (x: number) => Object.values(against(x)).join(" "); // "5% less than", "about as much as"
/** The page about one country says this under its tariff. In a group, the answer can rest on a few countries where the tariff may not decide. */
export function onPaperNote(changes: Change[], { ids, side }: Pick<Subject, "ids" | "side">, { importers }: Pick<Outcome, "importers">, naming: Naming): string | undefined {
  if (side !== "buys" || ids.length < 2 || !changes.some((c) => c.kind === "duty")) return undefined;
  const barred = ids.filter((id) => bannedIn(naming.byId.get(id)?.ban, LAB_YEARS.at(-1)!));
  if (!barred.length) return undefined;
  const names = barred.map((id) => nameOf(naming, id)).sort((a, b) => a.replace("the ", "").localeCompare(b.replace("the ", "")));
  const where = names.length > 6 ? `${names.length} of these countries` : inARow(names);
  const rest = importers.filter((c) => ids.includes(c.id) && !barred.includes(c.id));
  const [before, after] = (["before", "after"] as const).map((when) => rest.reduce((sum, c) => sum + c.tonnes[when], 0)) as [number, number];
  const without = before > 0 ? ` Without ${barred.length > 1 ? "them" : "it"}, the model has the ${rest.length > 1 ? "others" : "other"} buying ${mix(changeFrom(before, after))} before.` : "";
  return `On paper, used clothes are banned or need a permit in ${where}, so a tariff may decide little there.${without}`;
}

/** In the model a ban is perfect. In the records it isn't. */
export const banNote = (changes: Change[]): string | undefined =>
  changes.some((c) => c.kind === "ban" || c.kind === "exportBan") ? "The model takes a ban at its word: nothing gets through. In countries that ban used clothes today, some still does." : undefined;

const both = (pairs: (Pair | undefined)[]) => (["before", "after"] as const).map((when) => pairs.reduce((sum, p) => sum + (p?.[when] ?? 0), 0)) as [number, number];

/** docs/MODEL.md, section 11: dollars are balanced. So someone's tonnes can rise where the model has them trading less, and the other way round. */
export function weightNote({ side, ids, tonnes }: Subject, { atOldPrices }: Pick<Outcome, "atOldPrices">, naming: Naming): string | undefined {
  const [before, after] = both(ids.map((id) => atOldPrices[side][id]));
  const more = tonnes.after - tonnes.before;
  // Where the answer itself says "about as much", there is nothing to explain.
  if (Math.abs(more) < HARDLY * tonnes.before || more * (after - before) >= 0) return undefined;
  const [who, their] = ids.length === 1 ? [nameOf(naming, ids[0]!), "Its"] : ["these countries", "Their"];
  return (
    `The model balances dollars, not tonnes. In dollars at the old prices, ${who} would ${side === "buys" ? "buy" : "ship"} ${mix(changeFrom(before, after))} before. ` +
    `${their} tonnes ${more > 0 ? "rise" : "fall"} because a larger part would be bales that cost ${more > 0 ? "less" : "more"} a kilo.`
  );
}

/** The one time the boxes after the bale and the list of countries don't add up, for the same reason. */
export function heavierNote({ side, ids, tonnes }: Subject, { worldTonnes, atOldPrices }: Pick<Outcome, "worldTonnes" | "atOldPrices">, naming: Naming): string | undefined {
  const lost = tonnes.before - tonnes.after;
  if (!(lost > 0 && worldTonnes.after - worldTonnes.before > lost / 100)) return undefined;
  // Where more is given away, that is why, or part of it.
  const [before, after] = both(Object.values(atOldPrices.ships));
  if (after > before) return undefined;
  const who = ids.length === 1 ? `${nameOf(naming, ids[0]!)} loses` : "these countries lose";
  return `Other countries ${side === "buys" ? "gain" : "ship"} more tonnes than ${who}. The model balances dollars, not tonnes, and their bales cost less a kilo.`;
}

/** Something to know about an answer: its first sentence in bold, then the rest. */
export type Remark = { bold: string; text: string };

/** The tests were of much smaller changes than most of what can be asked here. */
function beyondTests(scored: Row[], { before, after }: Subject["tonnes"]): string {
  const size = (x: number) => Math.abs(x - 1);
  const tested = scored.map((r) => size(Math.exp(r.model)));
  const here = before ? size(after / before) : 0;
  if (here <= Math.max(...tested)) return "";
  return ` In those tests the model moves trade by ${share(Math.min(...tested))} to ${share(Math.max(...tested))}, and here by ${share(here)}. Nothing this large was tested.`;
}

/** What the scorecard says about every answer here. By rule, from the scores, so that it changes with them. */
export function trackRecord(rows: Row[] | undefined, tonnes?: Subject["tonnes"]): Remark {
  const bold = "The model has not been shown to work.";
  if (!rows) return { bold, text: "" }; // this much is true whatever the scores say
  const scored = rows.filter(isScored);
  const words = scored.map(verdict);
  const beyond = tonnes ? beyondTests(scored, tonnes) : "";
  const all = words.length;
  const judged = words.filter((w) => w !== "Can't tell");
  const right = judged.filter((w) => w === "In range").length;
  const start = `It was tested on ${all} real tariff changes`;
  const why = "because trade often moves that much by itself";
  if (!judged.length) return { bold, text: `${start}. None of them can be judged, ${why}.${beyond}` };
  const [unclear, rest] = [all - judged.length, judged.length === 1 ? "one" : judged.length];
  const which = unclear ? `the other ${rest}` : "them";
  const how = right === judged.length ? `was in range for ${which}` : right ? `was in range for ${right} of ${which}` : `was wrong about ${which}`;
  return { bold, text: `${unclear ? `${start}. ${unclear} of them can’t be judged, ${why}, and it ${how}.` : `${start}, and it ${how}.`}${beyond}` };
}

/** Somebody else's tariff is what Rwanda's has been since 2016. Then what happened there stands beside the answer. */
export function asInRwanda(changes: Change[], rows: Row[] | undefined): Remark | undefined {
  const same = changes.some((c) => c.kind === "duty" && c.duty.perKg === 2.5 && !c.duty.percent && c.exporters !== "all" && !Array.isArray(c.exporters) && !c.importers.includes("RWA"));
  const [came, stayed] = ["eac-2016-rwanda", "eac-2016-rwanda-kept"].map((id) => rows?.find((r) => r.id === id));
  const on = sentOn("RWA");
  if (!same || !came || !stayed || !on) return undefined;
  return {
    bold: "Rwanda has charged this since 2016.",
    text:
      `For Rwanda the model says ${against(came.model).much}. Next to similar countries, ${against(came.happened).much} came in there ` +
      `and ${against(stayed.happened).much} stayed, because by its own records most of what came in went on to ${on.to}. The model can’t say whether traders would do the same here.`,
  };
}

/** What a tariff brings in is where the model is furthest from Rwanda's own records. This stands with every answer that says "more". */
export function takenNote(money: Pick<Line, "id" | "before" | "after">[], rows: Row[] | undefined): Remark | undefined {
  const rwanda = rows?.find((r) => r.collected);
  const there = rwanda?.collected;
  const line = money.find((l) => l.id === "revenue");
  // Up to a tenth either way hangs on what is guessed for freight: docs/MODEL.md, section 11.
  const brought = (x: number) => (Math.abs(Math.exp(x) - 1) < 0.1 ? "about as much" : against(x).much);
  if (!rwanda || !there || !line || !(line.after > (line.before ?? 0))) return undefined;
  return {
    bold: "Don’t count on the tariff collected.",
    text:
      `The model taxes every bale that still comes in. For Rwanda it says that the tariff brings in ${against(there.model).much} ${against(there.model).than} in ${span(rwanda.baseYears)}. ` +
      `By the tonnes that Rwanda’s customs cleared to stay there, it brought in ${brought(there.happened)} in ${span(rwanda.windowYears)} than in ${rwanda.year - 1}, and ${brought(there.later.happened)} in ${span(there.later.years)}. ` +
      // tests/lab.test.ts checks the years, and that it was more.
      `That count ends in ${there.later.years.at(-1)}. Far more stayed in 2022 and 2023, and it isn’t known how much tariff was paid on that.`,
  };
}

/** What the guess about new clothes is worth: the same sum for Rwanda, next to two counts of what came in. In three parts, around a link. */
export function newClothesNote(rows: Row[] | undefined): [string, string, string] | undefined {
  const there = rows?.find((r) => r.newClothes)?.newClothes;
  const about = (x: number) => bare(Math.round(x / 100) * 100, "tonnes");
  return there && [
    `For Rwanda’s tariff of 2016 the same sum says ${about(there.model)} tonnes more a year. Next to 2015,`,
    "its trade ministry",
    `has about ${about(there.happened)} more of four kinds of clothes. What Rwanda told the United Nations has about ${about(there.all)} more of all kinds, but much of that weight is an estimate. So this may be far too high.`,
  ];
}

/** Why an answer can't be trusted. It stands above the answer, and the line on top of a phone warns too. */
export type Warning = Remark & {
  /** It is about everything in the answer, and not about one country in a group. */
  whole: boolean;
  /** The part it is about is so small that a black box would say too much. */
  aside: boolean;
};
type Traded = Pick<Outcome, "importers" | "exporters">;
/** Don't trust what the model says about one place: the whole answer if it is about nobody else, and otherwise its part. */
export function distrust(place: { id: string; name: string }, { side, ids, tonnes }: Subject, outcome: Traded, text: string): Warning | undefined {
  if (!ids.includes(place.id)) return undefined;
  const whole = ids.length === 1;
  const own = outcome[side === "buys" ? "importers" : "exporters"].find((c) => c.id === place.id)?.tonnes.before ?? 0;
  return { bold: whole ? "Don’t trust this answer." : `Don’t trust ${place.name}’s part of this answer.`, text, whole, aside: !whole && own < 0.05 * tonnes.before };
}
/** Rwanda's answer can't be trusted, for reasons that Rwanda's own figures show. */
export function rwandaNote(subject: Subject, outcome: Traded, records?: RwandaRecords): Warning | undefined {
  const on = sentOn("RWA");
  if (!on) return undefined;
  const warn = (text: string) => distrust({ id: "RWA", name: "Rwanda" }, subject, outcome, text);
  if (subject.side === "ships") return warn(`World trade records miss most of what Rwanda sends on to ${on.to}, and the model starts from those records.`);
  const over = (list: number[]) => LAB_YEARS.reduce((sum, year) => sum + (list[records!.years.indexOf(year)] ?? 0), 0);
  const most = records ? share(over(records.toCongo) / over(records.imports)) : "most";
  return warn(
    `By Rwanda’s own records, ${most} of the used clothes it brought in from ${LAB_YEARS[0]} to ${LAB_YEARS.at(-1)} went on to ${on.to}, and those need not pay its tariff. ` +
      `The model does not know that. World trade records also leave out most of what Rwanda bought in 2023.`,
  );
}
