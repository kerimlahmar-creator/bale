// The Rwanda story, step by step. The tonnes come from Rwanda's own reports (public/data/rwanda.json), and the last three
// steps from its rows on the scorecard. What the law says and what others found are typed in here, with the source
// beside them. The law was checked in docs/research/policy-events.md, section 3.
import type { RwandaRecords, Yearly } from "../../../data/format.ts";
import { clearedIn, collectedIn, NEW_TARIFF, oldTariff, priceIn } from "../../../data/rwanda.ts";
import type { Row, Source } from "../../../data/scorecard.ts";
import { MINISTRY } from "../studies.ts";
import { against, change, changeFrom, moved, span, times } from "../../changes.ts";
import { amount, bare } from "../../numbers.ts";
import { average, congoShare, middleOfOthers, stayedIn } from "../scorecard/lines.ts";
import { counts, drawn, moreOut, says } from "../scorecard/words.ts";
import { INTO_RWANDA, MAP, TONNES } from "../unctad.ts";

export const RWANDA = "RWA";
/** The years the scorecard compares: section 10.2 of docs/MODEL.md. */
export const BEFORE = [2013, 2014, 2015];
export const AFTER = [2017, 2018, 2019];
/** Two more years in which little stayed. */
const THEN = [2020, 2021];
/** The three after those. The word for the model would be another for them. */
export const LATER = [2020, 2021, 2022];
/** The years in which much of it stayed again. */
export const AGAIN = [2022, 2023];

/** When the new tariff began. */
export const STARTS = { year: 2016, month: 7 };
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const SOURCES = {
  imports: { title: "Rwanda’s own reports of imports", url: "https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/2017/tradeflow/Imports/partner/ALL/product/630900" },
  exports: { title: "Rwanda’s own reports of exports", url: "https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/2017/tradeflow/Exports/partner/ALL/product/630900" },
  june: { title: "UN Comtrade, June 2016", url: "https://comtrade.un.org/en/trade-statistics?freq=M&flow=M,X&cmd=6309&partner=0&reporter=646&period=201606" },
  july: { title: "UN Comtrade, July 2016", url: "https://comtrade.un.org/en/trade-statistics?freq=M&flow=M,X&cmd=6309&partner=0&reporter=646&period=201607" },
  people: { title: "World Bank, population", url: "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=RW" },
  law: { title: "East African Community gazette, June 30, 2016, page 2", url: "https://web.archive.org/web/20171007214415id_/http://www.eac.int/sites/default/files/docs/eac_gazette_no._5_of_2016.pdf" },
  congress: { title: "Library of Congress, October 2024, pages 21 and 22", url: "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf" },
  oldLaw: { title: "Rwanda Revenue Authority, for the old tariff", url: "https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf" },
  transit: { title: "East African customs act, section 85", url: "https://www.rra.gov.rw/fileadmin/user_upload/eac_customs_management_act___2011.pdf" },
  dispatch: { title: "Rwanda Dispatch, April 14, 2025", url: "https://rwandadispatch.com/smuggled-to-sell-the-hidden-trade-behind-rwandas-used-clothes-market/" },
  customs: { title: "Rwanda’s trade ministry, December 2022, PDF page 51", url: MINISTRY.url },
  cabinet: { title: "Rwanda’s trade ministry, December 2022, PDF page 14", url: `${MINISTRY.url}#page=14` },
  congo: { title: "DR Congo’s own reports of imports, 2017", url: "https://wits.worldbank.org/trade/comtrade/en/country/ZAR/year/2017/tradeflow/Imports/partner/ALL/product/630900" },
  shipped: { title: "What other countries say they shipped to Rwanda in 2015 (JSON)", url: "https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=6309&partnerCode=646&period=2015&flowCode=X&partner2Code=0&customsCode=C00&motCode=0" },
  china: { title: "Everywhere that China says it shipped used clothes in 2017 (JSON)", url: "https://comtradeapi.un.org/public/v1/preview/C/A/HS?cmdCode=6309&reporterCode=156&period=2017&flowCode=X&partner2Code=0&customsCode=C00&motCode=0" },
  wolff: { title: "Emil Wolff, “The global politics of African industrial policy”, 2020", url: "https://doi.org/10.1080/09692290.2020.1751240" },
  heron: { title: "Peter O’Reilly and Tony Heron, “Institutions, ideas and regional policy (un-)coordination”, 2022", url: "https://doi.org/10.1080/09692290.2022.2062614" },
  behuria: { title: "Pritish Behuria, “Twenty-first Century Industrial Policy in a Small Developing Country”, 2019", url: "https://doi.org/10.1111/dech.12498" },
  threat: { title: "US review of duty-free access, June 20, 2017", url: "https://www.federalregister.gov/documents/full_text/text/2017/06/20/2017-12784.txt" },
  back: { title: "East African Community gazette, February 26, 2018, page 3", url: "https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf" },
  us: { title: "US Trade Representative, July 30, 2018", url: "https://ustr.gov/about-us/policy-offices/press-office/press-releases/2018/july/president-donald-j-trump-upholds-agoa" },
  now: { title: "East African Community gazette, June 30, 2026", url: "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf" },
  smuggled: { title: "International Growth Centre, October 2017, page 7", url: "https://www.theigc.org/sites/default/files/2018/08/Frazer-and-Steenbergen-2017-policy-brief-Rwanda.pdf" },
  seized: { title: "The EastAfrican, February 3, 2018", url: "https://www.theeastafrican.co.ke/tea/business-tech/rwanda-fights-secondhand-clothes--10801472" },
  sellers: { title: "Romaine Loubes, “The sources of factor immobility among self-employed workers”, working paper, pages 1 and 3", url: "https://rloubes.github.io/Website/files/WP_TradeStuck.pdf" },
  makers: { title: "The same paper, page 6", url: "https://rloubes.github.io/Website/files/WP_TradeStuck.pdf#page=6" },
  new2015: { title: "UN Comtrade, new clothes in 2015 (JSON)", url: "https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=646&period=2015&partnerCode=0&cmdCode=61,62&flowCode=M&partner2Code=0&motCode=0&customsCode=C00" },
  new2017: { title: "UN Comtrade, new clothes in 2017 (JSON)", url: "https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=646&period=2017&partnerCode=0&cmdCode=61,62&flowCode=M&partner2Code=0&motCode=0&customsCode=C00" },
  new2019: { title: "UN Comtrade, new clothes in 2019 (JSON)", url: "https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=646&period=2019&partnerCode=0&cmdCode=61,62&flowCode=M&partner2Code=0&motCode=0&customsCode=C00" },
  advice: { title: "Garth Frazer and Victor Steenbergen, October 2017, page 1", url: "https://www.theigc.org/sites/default/files/2018/08/Frazer-and-Steenbergen-2017-policy-brief-Rwanda.pdf" },
  frazer: { title: "Garth Frazer, 2008", url: "https://www.jstor.org/stable/20108883" },
  brooks: { title: "Andrew Brooks and David Simon, 2012", url: "https://www.academia.edu/1984174/Unravelling_the_Relationships_between_Used_Clothing_Imports_and_the_Decline_of_African_Clothing_Industries" },
} satisfies Record<string, Source>;

/** One year of Rwanda's own reports, in tonnes. */
export type Year = { year: number; came: number; out: number; toCongo: number; stayed: number };
export type Month = { year: number; month: number; came: number; out: number };
/** Three years drawn as one bale: a fold for each, or a single one if the records have less than nothing for a year. */
export type Together = { name: string; tonnes: number }[];
/** Years with a line under them, and what to write there. */
export type Span = { years: number[]; words: string };
/** What the picture shows. `look` is what to look at first. */
export type Shown =
  | { kind: "year"; year: Year; look?: "came" | "out" }
  /** In dollars a kilo. */
  | { kind: "kilo"; price: number; duties: { when: string; words: string; duty: number }[] }
  | { kind: "months"; months: Month[] }
  | { kind: "every"; years: Year[]; about: number[]; named: number[] }
  | { kind: "counts"; counted: { name: string; change: number; before: Together; after: Together }[] }
  | { kind: "similar"; row: Row }
  | { kind: "model"; rows: Row[] }
  /** What stayed, next to what would have by the model: its range from `least` to `most`, in tonnes a year. */
  | { kind: "range"; years: Year[]; model: { from: number; least: number; most: number; words: string }; spans: Span[] };
export type Step = {
  id: string;
  text: string;
  /** What follows from it, in smaller letters. */
  so?: string;
  /** The words for the model, the same as on the scorecard. */
  verdicts?: { of: string; word: string; because: string }[];
  note?: string;
  sources?: Source[];
  shown: Shown;
  /** The picture in a sentence, for people who can't see it. */
  picture: string;
};

export const yearsOf = (records: RwandaRecords): Year[] =>
  records.years.map((year, n) => ({ year, came: records.imports[n]!, out: records.exports[n]!, toCongo: records.toCongo[n]!, stayed: stayedIn(records, year) }));
/** What stayed, in tonnes a year. */
const stayedOver = (records: RwandaRecords, list: number[]) => average(list.map((year) => stayedIn(records, year)));
/** In whole percent, as the text gives it: "99%". */
const lost = (before: number, after: number) => change(changeFrom(before, after)).replace(/^[−+]/, "");

/** The answer to the heading, for those who read no further. "Five years", "half" and the last year are checked in the tests. */
export function shortAnswer(records: RwandaRecords): string {
  const before = stayedOver(records, BEFORE);
  return (
    `On paper, yes, for five years. From ${span(AFTER)}, ${lost(before, stayedOver(records, AFTER))} less stayed in the country than before, and ${lost(before, stayedOver(records, THEN))} less in ${span(THEN)}. ` +
    `But most of what still came in was sent on to DR Congo, and nobody knows how much was smuggled back. In ${span(AGAIN)} about half as much as before was staying again, and in ${records.years.at(-1)} nothing was.`
  );
}
/** Whose numbers these are, before the first of them. The section `#records` says more. */
export function whoseRecords(records: RwandaRecords): string {
  const [from, to] = [2015, 2017].map((year) => records.imports[records.years.indexOf(year)]!) as [number, number];
  const [theirs, ours] = [changeFrom(INTO_RWANDA[2015], INTO_RWANDA[2017]), changeFrom(from, to)].map((x) => change(x).replace(/^[−+]/, ""));
  return `These are Rwanda’s own records. The globe’s are a little different, and leave out most of what went on to DR Congo. On a map by the United Nations’ trade body, imports fell by only ${theirs} from 2015 to 2017, and here by ${ours}.`;
}
export const monthsOf = ({ months: { from, imports, exports } }: RwandaRecords): Month[] =>
  imports.map((came, n) => ({ year: from + Math.floor(n / 12), month: (n % 12) + 1, came, out: exports[n]! }));
export const dollars = (x: number) => `$${x.toFixed(2)}`;
/** With a minus sign where more went out than came in: "−3,546". */
export const signed = (tonnes: number): string => (tonnes < 0 ? `−${bare(-tonnes, "tonnes")}` : bare(tonnes, "tonnes"));
const sayYear = ({ year, came, out, stayed }: Year) =>
  `Picture: in ${year}, ${amount(came, "tonnes")} came in, ${bare(out, "tonnes")} went out again and ${bare(stayed, "tonnes")} stayed.`;

export function storyOf(records: RwandaRecords, yearly: Yearly, rows: Row[]): Step[] {
  const years = yearsOf(records);
  const [in2014, in2015, in2017, in2018] = [2014, 2015, 2017, 2018].map((y) => years.find((i) => i.year === y)!) as [Year, Year, Year, Year];
  const at = records.years.indexOf(2015);
  const kilos = (in2015.came * 1000) / records.people[at]!;
  const price = priceIn(yearly, 2015);
  const cents = Math.round(100 * price);
  const duty = { old: oldTariff(price), new: NEW_TARIFF };
  const cleared = (year: number) => bare(clearedIn(records, year), "tonnes");
  const collected = (year: number) => `$${(collectedIn(records, yearly, year) / 1e6).toFixed(1)} million`;

  const during = (list: number[]) => years.filter((i) => list.includes(i.year));
  const mean = (list: number[], of: "came" | "stayed") => average(during(list).map((i) => i[of]));
  const fell = (of: "came" | "stayed") => changeFrom(mean(BEFORE, of), mean(AFTER, of));
  const together = (list: number[], of: "came" | "stayed"): Together => {
    const found = during(list);
    const all = found.reduce((sum, i) => sum + i[of], 0);
    return found.some((i) => i[of] < 0) ? [{ name: span(list), tonnes: Math.max(0, all) }] : found.map((i) => ({ name: String(i.year), tonnes: i[of] }));
  };
  const count = (name: string, of: "came" | "stayed") => ({ name, change: fell(of), before: together(BEFORE, of), after: together(AFTER, of) });
  const counted = [count("Came in", "came"), count("Stayed", "stayed")];
  const lower = (x: number) => against(x).much.replace("less", "lower").replace("more", "higher");
  const by = (x: number) => change(x).replace(/^[−+]/, "");
  const share = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`;

  const months = monthsOf(records);
  const starts = months.findIndex((m) => m.year === STARTS.year && m.month === STARTS.month);
  const [june, july] = [months[starts - 1]!, months[starts]!];
  const cameIn = (from: number) => months.slice(from, from + 12).reduce((sum, m) => sum + m.came, 0);
  const [before, after] = [cameIn(starts - 12), cameIn(starts)];

  const since = years.filter((y) => y.year > STARTS.year);
  const lastYear = since.at(-1)!;

  const kept = rows.find((r) => r.country === RWANDA && r.kept);
  const others = otherSide(records);
  const steps: Step[] = [
    {
      id: "2015",
      text: `In 2015 Rwanda brought in ${amount(in2015.came, "tonnes")} of used clothes, about ${Math.round(kilos)} kilos for every person.`,
      note: "The cloth is all one gray: these figures are totals, and don’t say where it was shipped from.",
      sources: [SOURCES.imports, SOURCES.exports, SOURCES.people],
      shown: { kind: "year", year: in2015 },
      picture: sayYear(in2015),
    },
    {
      id: "duty",
      text: `On July 1, 2016 it raised the tariff to $2.50 a kilo, on clothes that cost about ${cents} cents a kilo. Before, it was 35% or $0.20 a kilo, whichever was higher.`,
      note: "Shoes went to $5.00. The price is the average for 2015 at the exporter’s port, before freight.",
      sources: [SOURCES.law, SOURCES.congress, SOURCES.oldLaw],
      shown: {
        kind: "kilo",
        price,
        duties: [
          { when: "Until June 2016", words: `Tariff about ${dollars(duty.old)}`, duty: duty.old },
          { when: "From July 2016", words: `Tariff ${dollars(duty.new)}`, duty: duty.new },
        ],
      },
      picture: `Picture: on a kilo that cost ${dollars(price)}, the tariff was about ${dollars(duty.old)} until June 2016, and ${dollars(duty.new)} from July.`,
    },
    {
      id: "month",
      text: `Imports fell that very month, from ${amount(june.came, "tonnes")} in June to ${bare(july.came, "tonnes")} in July.`,
      so: `In the twelve months from July, ${amount(after, "tonnes")} came in, ${against(changeFrom(before, after)).much} than in the twelve before.`,
      // Half of a peak is a smaller fall than it sounds.
      note: `Those twelve were a peak: ${bare(before / 12, "tonnes")} tonnes a month, against ${bare(cameIn(0) / 12, "tonnes")} in ${months[0]!.year}. Traders may have hurried to bring clothes in under the old tariff: in November 2015 Rwanda’s cabinet had already asked for a plan to end the trade.`,
      sources: [SOURCES.june, SOURCES.july, SOURCES.cabinet],
      shown: { kind: "months", months },
      picture: `Picture: what came in each month drops in July 2016. What went out again climbs from ${bare(june.out, "tonnes")} tonnes in June to ${bare(months[starts + 5]!.out, "tonnes")} in December.`,
    },
    {
      id: "half",
      text: `In 2017 it brought in ${amount(in2017.came, "tonnes")}, about half as much as in 2015.`,
      // Half of a peak is a smaller fall than it sounds.
      note:
        `2015 was the highest year in these records. Against 2014, imports in 2017 were ${lower(changeFrom(in2014.came, in2017.came))}. ` +
        `The countries that shipped clothes there wrote down no such peak, and far less in all: ${amount(others.listed([2015]), "tonnes")}, ${by(others.sellers(2014, 2015))} more than in 2014. Rwanda has ${by(changeFrom(in2014.came, in2015.came))} more.`,
      sources: [SOURCES.shipped],
      shown: { kind: "year", year: in2017, look: "came" },
      picture: sayYear(in2017),
    },
    {
      id: "out",
      text: `But ${amount(in2017.out, "tonnes")} went out again, ${Math.round(in2017.out / in2015.out)} times as much as in 2015. Of that, ${share(in2017.toCongo, in2017.out)} went to DR Congo. Goods that only pass through don’t pay the tariff.`,
      so: `That is what Rwanda wrote down. DR Congo’s own reports have ${amount(others.congoGot(2017), "tonnes")} coming from Rwanda that year.`,
      sources: [SOURCES.transit, SOURCES.dispatch, SOURCES.congo],
      shown: { kind: "year", year: in2017, look: "out" },
      picture: sayYear(in2017),
    },
    {
      id: "stayed",
      text: `So on paper almost nothing stayed: ${amount(in2017.stayed, "tonnes")}, against ${bare(in2015.stayed, "tonnes")} in 2015. That is what the records say. Some bales were smuggled back from DR Congo, and nobody knows how many.`,
      so:
        `Customs’ own count of used clothes cleared into the country fell from ${cleared(2015)} tonnes to ${cleared(2017)}. ` +
        `By that count the higher tariff brought in less money: about ${collected(2017)} in 2017, against about ${collected(2015)} in 2015. In 2021, where the count ends, it was about ${collected(2021)}.`,
      note: "What stayed is what came in less what went out. The money is our own sum: the tonnes cleared times the tariff, with a tenth added to the price in 2015 for freight.",
      sources: [SOURCES.customs, SOURCES.seized],
      shown: { kind: "year", year: in2017 },
      picture: sayYear(in2017),
    },
    {
      id: "counts",
      text: `Did the trade fall by ${by(counted[0]!.change)} or by ${by(counted[1]!.change)}? It depends on what you count. Imports were ${lower(counted[0]!.change)} in ${span(AFTER)} than in ${span(BEFORE)}. What stayed in Rwanda was ${lower(counted[1]!.change)}.`,
      note: moreOut(during(AFTER), mean(BEFORE, "stayed")),
      shown: { kind: "counts", counted },
      picture: `Picture: what came in over three years, ${change(counted[0]!.change)}, and what stayed, ${change(counted[1]!.change)}.`,
    },
    {
      id: "us",
      text: "It was meant to be a plan for all of East Africa. The US threatened to end the countries’ duty-free access, and Kenya, Uganda and Tanzania went back to 35%. Rwanda didn’t.",
      so: "In July 2018 the US suspended duty-free entry for clothes made in Rwanda, about $1.5 million of trade in 2017. Rwanda still has its tariff.",
      sources: [SOURCES.threat, SOURCES.back, SOURCES.us, SOURCES.now],
      shown: { kind: "year", year: in2018 },
      picture: sayYear(in2018),
    },
    {
      id: "since",
      text: `The fall did not last. In ${span(AGAIN)}, ${amount(Math.round(stayedOver(records, AGAIN) / 100) * 100, "tonnes")} a year stayed, about half as much as before the tariff. In ${lastYear.year} more went out than came in.`,
      so: `Over all ${since.length} full years so far, ${span(since.map((y) => y.year))}, what stayed was ${lost(mean(BEFORE, "stayed"), stayedOver(records, since.map((y) => y.year)))} lower than before.`,
      note: `We found nothing that explains these ups and downs, and no count of the tariff collected after 2021.${kept ? ` The next two steps compare only ${span(AFTER)}, the first three full years after the tariff.` : ""}`,
      sources: [SOURCES.imports, SOURCES.exports, SOURCES.now],
      shown: { kind: "every", years, about: [...AGAIN, lastYear.year], named: [2015, 2017, AGAIN[0]!, lastYear.year] },
      picture: `Picture: what stayed in each year. ${[in2015, in2017, ...years.filter((y) => y.year >= AGAIN[0]!)].map((y) => `${y.year}: ${signed(y.stayed)} tonnes`).join(". ")}.`,
    },
  ];

  if (!kept) return steps;
  const both = [kept, ...rows.filter((r) => r.country === RWANDA && !r.kept)];
  // The scorecard's fall in imports is another number than the one in the step on what to count, so say why.
  const differs = both.slice(1).map((row) => `Here, what happened is measured against the similar countries. So ${counts(row)!.toLowerCase()} ${moved(row.happened)}, not ${by(row.raw)}. `);
  steps.push(
    {
      id: "similar",
      text: `Was it the tariff, or would it have happened anyway? Compare ${kept.controls.length} other African countries, which made no big change to theirs. What stayed in Rwanda ${moved(kept.raw)}. The middle one of those countries imported ${against(kept.raw - kept.happened).much}.`,
      so: `Trade also goes up and down by itself. Nine in ten of those countries ended within ${times(kept.normal)} of the middle one, up or down. ${
        kept.clear
          ? "What happened in Rwanda is far more than that, which points to the tariff."
          : "What happened in Rwanda is no more than that, so this can’t tell."
      }`,
      note:
        `Each gray line is one of those countries, and the black one is what stayed in Rwanda, all against their own average in ${span(kept.baseYears)}. ` +
        `The countries are those south of the Sahara that bought at least 500 tonnes a year and have no large change of tariff on record. ` +
        `DR Congo is one, and part of what it bought came through Rwanda. Without it the middle one imported ${against(middleOfOthers(kept, yearly, ["COD"])).much}.`,
      shown: { kind: "similar", row: kept },
      picture: `Picture: a line for what stayed in Rwanda and one for the imports of each similar country. Compared with them, what stayed ${moved(kept.happened)}.`,
    },
    {
      id: "model",
      text: `For a tariff like this, the model says that trade falls by ${by(kept.model)}, with a range from ${by(kept.high)} to ${by(kept.low)}.`,
      verdicts: both.map((row) => ({ of: counts(row)!, ...says(row) })),
      note: `${differs.join("")}Rwanda’s figures were known before the model’s numbers were set, so this is not a test of the model.`,
      shown: { kind: "model", rows: both },
      picture: `Picture: ${both.map((row) => `${counts(row)}. ${drawn(row)}`).join(" ")}`,
    },
  );

  const start = mean(BEFORE, "stayed");
  const later = changeFrom(start, mean(LATER, "stayed"));
  const inside = later >= kept.low && later <= kept.high;
  const same = inside === kept.inRange;
  const [least, most] = [start * Math.exp(kept.low), start * Math.exp(kept.high)];
  const words = `${by(kept.high)} to ${by(kept.low)} less than in ${span(BEFORE)}`;
  const less = (x: number) => against(x).much;
  steps.push({
    id: "years",
    text: `${same ? "The next three years say the same." : "Take other years, and the answer changes."} In ${span(LATER)}, what stayed was ${lower(later)} than before the tariff, and that is ${inside ? "inside" : "outside"} the model’s range${same ? " too" : ""}.`,
    so: `${same ? "" : `So “${says(kept).word}” depends on which three years you take. `}The scorecard takes ${span(AFTER)}, the first three full years after the change, as it does for every country. That rule was fixed before the model was run.`,
    shown: {
      kind: "range",
      years,
      model: { from: STARTS.year + 1, least, most, words },
      spans: [
        { years: AFTER, words: less(fell("stayed")) },
        { years: LATER, words: less(later) },
      ],
    },
    picture: `Picture: what stayed in each year, next to what the model says, ${words}: between ${bare(least, "tonnes")} and ${bare(most, "tonnes")} tonnes a year. In ${span(AFTER)} it was ${less(fell("stayed"))}, and in ${span(LATER)} ${less(later)}.`,
  });
  return steps;
}

/** The same trade as the countries at its other end wrote it down. */
function otherSide({ years, sellers, chinaSent, congoGot, imports }: RwandaRecords) {
  const at = (list: (number | null)[], year: number) => list[years.indexOf(year)]!;
  const sum = (list: (number | null)[], span: number[]) => span.reduce((all, year) => all + (at(list, year) ?? 0), 0);
  const withoutChina = (span: number[]) => sum(sellers, span) - sum(chinaSent, span);
  const over = (list: (number | null)[], span: number[]) => average(span.map((year) => at(list, year)));
  return {
    congoGot: (year: number) => at(congoGot, year),
    /** What all sellers list for these years together, and what Rwanda does. */
    listed: (span: number[]) => sum(sellers, span),
    imported: (span: number[]) => sum(imports, span),
    /** The years in which China, though it reported its trade, has no line for Rwanda. */
    chinaSilent: (year: number) => at(chinaSent, year) === null,
    withoutChinaOver: changeFrom(withoutChina(BEFORE), withoutChina(AFTER)),
    sellers: (from: number, to: number) => changeFrom(at(sellers, from), at(sellers, to)),
    imports: (from: number, to: number) => changeFrom(at(imports, from), at(imports, to)),
    /** Three years before the tariff against three after it. */
    sellersOver: changeFrom(over(sellers, BEFORE), over(sellers, AFTER)),
    importsOver: changeFrom(over(imports, BEFORE), over(imports, AFTER)),
  };
}

export type Item = { text: string; sources?: Source[] };
/** What is still open. */
export function unknowns(records: RwandaRecords): Item[] {
  const years = yearsOf(records);
  const [in2015, in2017] = [2015, 2017].map((year) => years.find((y) => y.year === year)!) as [Year, Year];
  const again = years.find((y) => y.year === AGAIN[0])!;
  const last = years.at(-1)!;
  const others = otherSide(records);
  const by = (x: number) => change(x).replace(/^[−+]/, "");
  return [
    {
      text:
        "How much was smuggled back. From March to May 2017, 80 tonnes of smuggled clothes were found, and from July to December 230 tonnes coming from DR Congo and Uganda were seized. In January 2025 the police caught 35 bales coming in from DR Congo. " +
        `If one bale in ten that went there in 2017 came back, ${amount(in2017.stayed + in2017.toCongo / 10, "tonnes")} stayed that year, and not ${bare(in2017.stayed, "tonnes")}.`,
      sources: [SOURCES.smuggled, SOURCES.seized, SOURCES.dispatch],
    },
    {
      text:
        `Whether every bale that was written down for DR Congo got there. DR Congo’s own reports never have more than ${Math.ceil(100 * congoShare(records, STARTS.year + 1))}% of them: ${amount(others.congoGot(2017), "tonnes")} in 2017, where Rwanda has ${bare(in2017.toCongo, "tonnes")}. ` +
        "They may name the country that a bale first came from, or miss what crosses that border. But goods that only pass through pay no tariff, so a bale that stayed behind saved its owner $2.50 a kilo.",
      sources: [SOURCES.congo],
    },
    {
      text:
        `Why 2015 stands out. Rwanda’s imports rose ${by(others.imports(2014, 2015))} that year, and what other countries say they shipped there rose ${by(others.sellers(2014, 2015))}. Traders may have filled up from stores in Kenya or Tanzania, because East Africa’s leaders had discussed a ban in February 2015. Or too much was written down.`,
      sources: [SOURCES.shipped, SOURCES.cabinet],
    },
    {
      text:
        `Why the countries that shipped the clothes list so few. For ${span(BEFORE)} they have ${amount(others.listed(BEFORE), "tonnes")} in all, where Rwanda has ${bare(others.imported(BEFORE), "tonnes")}. For ${span(AFTER)} they have ${bare(others.listed(AFTER), "tonnes")}, and Rwanda ${bare(others.imported(AFTER), "tonnes")}. ` +
        `China is the largest supplier in Rwanda’s records for 2017, and ${others.chinaSilent(2017) ? "its own list has nothing for Rwanda that year" : "it lists far less"}. A seller may name the port where a bale left the ship, in Kenya or Tanzania. ` +
        `Between those years Rwanda’s imports fell by ${by(others.importsOver)}, and what the sellers list by ${by(others.sellersOver)}, or by ${by(others.withoutChinaOver)} without China.`,
      sources: [SOURCES.shipped, SOURCES.china],
    },
    {
      text: "How much already went to DR Congo before 2016 without being recorded. If it was a lot, less stayed in Rwanda before the tariff than these records say, and the real fall was smaller.",
    },
    {
      text: `Why customs cleared ${amount(records.cleared[records.years.indexOf(2015)]!, "tonnes")} in 2015, when by the trade reports ${bare(in2015.stayed, "tonnes")} stayed. Bale found no source that explains the difference.`,
    },
    {
      text:
        `Why about ${amount(Math.round(again.stayed / 1000) * 1000, "tonnes")} stayed in ${again.year}, under the same tariff. ` +
        `And in ${last.year} exports were ${amount(-last.stayed, "tonnes")} higher than imports. Bale found no source that explains either.`,
    },
  ];
}

/** What economists have found about this tariff and about used clothes in Africa. None of it comes from Bale. */
export const FOUND: Item[] = [
  {
    text: "Sellers earned less. Where the tariff hit hardest, the hourly earnings of self-employed shopkeepers grew 10% more slowly than elsewhere. Only one in eight of them sells used clothes, so for those it could be as much as 80%. They kept their shops. Women worked more hours there than before, and men fewer.",
    sources: [SOURCES.sellers],
  },
  {
    text: "Clothes got dearer. For years their prices had been falling against other prices, and the tariff ended that, first in the towns. In 2025 a trader said that a 40-kilo bale had gone from between $75 and $105 to between $250 and $400.",
    sources: [SOURCES.makers, SOURCES.dispatch],
  },
  {
    text: "Clothes made in Rwanda did not take the place of the imports to any real extent. New clothes from abroad did so only a little. About 3,600 tonnes of them came in in 2015, 6,400 in 2017 and 9,600 in 2019, by a count that the United Nations partly estimated. Of used clothes, about 35,000 fewer tonnes stayed in 2017 than in 2015. In dollars, new clothes first fell from $27 million to $17 million, and were at $34 million in 2019.",
    sources: [SOURCES.makers, SOURCES.new2015, SOURCES.new2017, SOURCES.new2019],
  },
  {
    text: "In 2017 two economists advised Rwanda to go back to the old tariff. They saw little to gain, and a risk that clothing factories would move to Kenya.",
    sources: [SOURCES.advice],
  },
  {
    text: "Why did only Rwanda go through with it? One study, with 21 interviews, says that its ruling party was strong enough to sit out the protests, and that the region’s largest clothing factories cared more about selling to the US. Another says that the East African Community could not hold its members to a shared plan. Both come from journals of political economy, and neither measures the trade.",
    sources: [SOURCES.wolff, SOURCES.heron],
  },
  {
    text: "Rwanda’s plan for its own clothing factories was held back by the loss of duty-free access to the US, by rivals in the region and by leaning on single firms, another study says.",
    sources: [SOURCES.behuria],
  },
  {
    text: "Do used clothes hurt clothing makers in Africa? One study blames them for about 40% of the fall in output from 1981 to 2000. Another says the figures can’t show which caused which.",
    sources: [SOURCES.frazer, SOURCES.brooks],
  },
];

/** Why this page has other numbers than the globe, and than the map of the United Nations' trade body. */
export function whyOwn(records: RwandaRecords, yearly: Yearly): Item[] {
  const at = (year: number) => records.years.indexOf(year);
  const own = (of: "imports" | "exports", year: number) => bare(records[of][at(year)]!, "tonnes");
  const world = (table: "usedInTonnes" | "usedOutTonnes", year: number) => bare(yearly[table][RWANDA]![yearly.years.indexOf(year)]!, "tonnes");
  const [theirs, ours] = [changeFrom(INTO_RWANDA[2015], INTO_RWANDA[2017]), changeFrom(records.imports[at(2015)]!, records.imports[at(2017)]!)];
  const cleared = records.cleared[at(2015)]!;
  const sold = (year: number) => records.sellers[at(year)]!;
  return [
    {
      text:
        `The numbers on this page are what Rwanda itself reported to the United Nations. The globe uses world trade records, which leave much of this out. For 2017 they have ${world("usedOutTonnes", 2017)} tonnes going out, and Rwanda has ${own("exports", 2017)}. ` +
        `For 2023 they have ${world("usedInTonnes", 2023)} coming in, and Rwanda has ${own("imports", 2023)}.`,
    },
    {
      text:
        `The United Nations’ trade body adjusts odd figures in its own map of this trade, and there the tariff did much less. It has ${bare(INTO_RWANDA[2015], "tonnes")} tonnes coming in for 2015 and ${bare(INTO_RWANDA[2017], "tonnes")} for 2017, which is ${against(theirs).much}. By Rwanda’s reports it was ${against(ours).much}. ` +
        `What the sellers say they shipped is lower still, ${bare(sold(2015), "tonnes")} tonnes and ${bare(sold(2017), "tonnes")}, which is ${against(changeFrom(sold(2015), sold(2017))).much}. ` +
        `So the answer depends on whose records you take. We take Rwanda’s, because its customs cleared ${bare(cleared, "tonnes")} tonnes into the country in 2015, ${cleared > INTO_RWANDA[2015] ? "more than that map has coming in" : "about what its reports say"}. But that count comes from the same office as the reports, so it is no second witness.`,
      sources: [MAP, TONNES, SOURCES.customs],
    },
  ];
}
