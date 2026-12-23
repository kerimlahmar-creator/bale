// The Rwanda story, step by step. The tonnes come from Rwanda's own reports (public/data/rwanda.json), and the last two
// steps from its rows on the scorecard. What the law says is typed in here, with its source beside it. All of it was
// checked in docs/research/policy-events.md, section 3.
import type { RwandaRecords, Yearly } from "../../../data/format.ts";
import type { Row, Source } from "../../../data/scorecard.ts";
import { against, change, changeFrom, moved, span, times } from "../../changes.ts";
import { amount, bare } from "../../numbers.ts";
import { doubtfulYears } from "../../places.ts";
import { average, stayedIn } from "../scorecard/lines.ts";
import { counts, drawn, moreOut, says } from "../scorecard/words.ts";

export const RWANDA = "RWA";
/** The years the scorecard compares: section 10.2 of docs/MODEL.md. */
export const BEFORE = [2013, 2014, 2015];
export const AFTER = [2017, 2018, 2019];

/** When the new tariff began. */
export const STARTS = { year: 2016, month: 7 };
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const SOURCES = {
  imports: { title: "Rwanda’s own reports of imports", url: "https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/2017/tradeflow/Imports/partner/ALL/product/630900" },
  exports: { title: "Rwanda’s own reports of exports", url: "https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/2017/tradeflow/Exports/partner/ALL/product/630900" },
  june: { title: "UN Comtrade, June 2016", url: "https://comtrade.un.org/en/trade-statistics?freq=M&flow=M,X&cmd=6309&partner=0&reporter=646&period=201606" },
  july: { title: "UN Comtrade, July 2016", url: "https://comtrade.un.org/en/trade-statistics?freq=M&flow=M,X&cmd=6309&partner=0&reporter=646&period=201607" },
  people: { title: "World Bank, population", url: "https://data.worldbank.org/indicator/SP.POP.TOTL?locations=RW" },
  law: { title: "East African Community gazette, June 30, 2016 (a charity’s copy)", url: "https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf" },
  congress: { title: "Library of Congress, October 2024, pages 21 and 22", url: "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf" },
  oldLaw: { title: "Rwanda Revenue Authority, for the old tariff", url: "https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf" },
  transit: { title: "East African customs act, section 85", url: "https://www.rra.gov.rw/fileadmin/user_upload/eac_customs_management_act___2011.pdf" },
  bales: { title: "Rwanda Dispatch, April 14, 2025", url: "https://rwandadispatch.com/smuggled-to-sell-the-hidden-trade-behind-rwandas-used-clothes-market/" },
  customs: { title: "Rwanda’s trade ministry, December 2022, PDF page 51", url: "https://www.minicom.gov.rw/fileadmin/user_upload/Minicom/Publications/Policies/Rwanda_Strategy_for_Textile_Apparel_and_Leather_Strategy__December_2022.pdf" },
  us: { title: "US Trade Representative, July 30, 2018", url: "https://ustr.gov/about-us/policy-offices/press-office/press-releases/2018/july/president-donald-j-trump-upholds-agoa" },
  now: { title: "East African Community gazette, June 30, 2026", url: "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf" },
  smuggled: { title: "International Growth Centre, October 2017, page 7", url: "https://www.theigc.org/sites/default/files/2018/08/Frazer-and-Steenbergen-2017-policy-brief-Rwanda.pdf" },
  seized: { title: "The EastAfrican, February 3, 2018", url: "https://www.theeastafrican.co.ke/tea/business-tech/rwanda-fights-secondhand-clothes--10801472" },
} satisfies Record<string, Source>;

/** One year of Rwanda's own reports, in tonnes. */
export type Year = { year: number; came: number; out: number; toCongo: number; stayed: number };
export type Month = { year: number; month: number; came: number; out: number };
/** What the picture shows. `look` is what to look at first. */
export type Shown =
  | { kind: "year"; year: Year; look?: "came" | "out" }
  /** In dollars a kilo. */
  | { kind: "kilo"; price: number; duties: { when: string; words: string; duty: number }[] }
  | { kind: "months"; months: Month[] }
  | { kind: "counts"; counted: { name: string; change: number }[] }
  | { kind: "similar"; row: Row }
  | { kind: "model"; rows: Row[] };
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

/** Every year that can be shown. Rwanda's reports for the last two disagree with its partners', so they are left out. */
export function yearsOf(records: RwandaRecords): Year[] {
  return records.years.flatMap((year, n) => {
    const [came, out] = [records.imports[n]!, records.exports[n]!];
    return doubtfulYears(RWANDA).includes(year) ? [] : [{ year, came, out, toCongo: records.toCongo[n]!, stayed: stayedIn(records, year) }];
  });
}
export const monthsOf = ({ months: { from, imports, exports } }: RwandaRecords): Month[] =>
  imports.map((came, n) => ({ year: from + Math.floor(n / 12), month: (n % 12) + 1, came, out: exports[n]! }));
export const dollars = (x: number) => `$${x.toFixed(2)}`;
const sayYear = ({ year, came, out, stayed }: Year) =>
  `Picture: in ${year}, ${amount(came, "tonnes")} came in, ${bare(out, "tonnes")} went out again and ${bare(stayed, "tonnes")} stayed.`;

export function storyOf(records: RwandaRecords, yearly: Yearly, rows: Row[]): Step[] {
  const years = yearsOf(records);
  const [in2014, in2015, in2017, in2018] = [2014, 2015, 2017, 2018].map((y) => years.find((i) => i.year === y)!) as [Year, Year, Year, Year];
  const at = records.years.indexOf(2015);
  const kilos = (in2015.came * 1000) / records.people[at]!;
  const paid = yearly.years.indexOf(2015);
  const price = yearly.usedInValue[RWANDA]![paid]! / yearly.usedInTonnes[RWANDA]![paid]!;
  const cents = Math.round(100 * price);
  const duty = { old: Math.max(0.35 * price, 0.2), new: 2.5 };
  const cleared = (year: number) => bare(records.cleared[records.years.indexOf(year)]!, "tonnes");

  const during = (list: number[]) => years.filter((i) => list.includes(i.year));
  const mean = (list: number[], of: "came" | "stayed") => average(during(list).map((i) => i[of]));
  const fell = (of: "came" | "stayed") => changeFrom(mean(BEFORE, of), mean(AFTER, of));
  const counted = [
    { name: "Imports", change: fell("came") },
    { name: "What stayed", change: fell("stayed") },
  ];
  const lower = (x: number) => against(x).much.replace("less", "lower").replace("more", "higher");
  const by = (x: number) => change(x).replace(/^[−+]/, "");
  const share = (part: number, whole: number) => `${Math.round((100 * part) / whole)}%`;

  const months = monthsOf(records);
  const starts = months.findIndex((m) => m.year === STARTS.year && m.month === STARTS.month);
  const [june, july] = [months[starts - 1]!, months[starts]!];
  const cameIn = (from: number) => months.slice(from, from + 12).reduce((sum, m) => sum + m.came, 0);
  const [before, after] = [cameIn(starts - 12), cameIn(starts)];

  const steps: Step[] = [
    {
      id: "2015",
      text: `In 2015 Rwanda brought in ${amount(in2015.came, "tonnes")} of used clothes, about ${Math.round(kilos)} kilos for every person.`,
      note: "The cloth is all one grey: these figures are totals, and don’t say where it was shipped from.",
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
      note: `Those twelve were a peak: ${bare(before / 12, "tonnes")} tonnes a month, against ${bare(cameIn(0) / 12, "tonnes")} in ${months[0]!.year}. Traders may have hurried to bring clothes in under the old tariff.`,
      sources: [SOURCES.june, SOURCES.july],
      shown: { kind: "months", months },
      picture: `Picture: what came in each month drops in July 2016. What went out again climbs from ${bare(june.out, "tonnes")} tonnes in June to ${bare(months[starts + 5]!.out, "tonnes")} in December.`,
    },
    {
      id: "half",
      text: `In 2017 it brought in ${amount(in2017.came, "tonnes")}, about half as much as in 2015.`,
      // Half of a peak is a smaller fall than it sounds.
      note: `2015 was the highest year in these records. Against 2014, imports in 2017 were ${lower(changeFrom(in2014.came, in2017.came))}.`,
      shown: { kind: "year", year: in2017, look: "came" },
      picture: sayYear(in2017),
    },
    {
      id: "out",
      text: `But ${amount(in2017.out, "tonnes")} went out again, ${Math.round(in2017.out / in2015.out)} times as much as in 2015. Of that, ${share(in2017.toCongo, in2017.out)} went to DR Congo. Goods that only pass through don’t pay the tariff.`,
      sources: [SOURCES.transit, SOURCES.bales],
      shown: { kind: "year", year: in2017, look: "out" },
      picture: sayYear(in2017),
    },
    {
      id: "stayed",
      text: `So almost nothing stayed: ${amount(in2017.stayed, "tonnes")}, against ${bare(in2015.stayed, "tonnes")} in 2015. Customs’ own count of used clothes cleared into the country fell from ${cleared(2015)} tonnes to ${cleared(2017)}.`,
      note: "What stayed is what came in less what went out.",
      sources: [SOURCES.customs],
      shown: { kind: "year", year: in2017 },
      picture: sayYear(in2017),
    },
    {
      id: "counts",
      text: `Did the trade fall by ${by(counted[0]!.change)} or by ${by(counted[1]!.change)}? It depends on what you count. Imports were ${lower(counted[0]!.change)} in ${span(AFTER)} than in ${span(BEFORE)}. What stayed in Rwanda was ${lower(counted[1]!.change)}.`,
      note: moreOut(during(AFTER), mean(BEFORE, "stayed")),
      shown: { kind: "counts", counted },
      picture: `Picture: ${counted.map((c) => `${c.name.toLowerCase()} ${change(c.change)}`).join(", ")}.`,
    },
    {
      id: "us",
      text: "In July 2018 the US answered by suspending duty-free entry for clothes made in Rwanda, about $1.5 million of trade in 2017. Rwanda kept its tariff, and it still has it.",
      sources: [SOURCES.us, SOURCES.now],
      shown: { kind: "year", year: in2018 },
      picture: sayYear(in2018),
    },
  ];

  const kept = rows.find((r) => r.country === RWANDA && r.kept);
  if (!kept) return steps;
  const both = [kept, ...rows.filter((r) => r.country === RWANDA && !r.kept)];
  // The scorecard's fall in imports is another number than the one in the step on what to count, so say why.
  const differs = both.slice(1).map((row) => `Here, what happened is measured against the similar countries. So ${counts(row)!.toLowerCase()} ${moved(row.happened)}, not ${by(row.raw)}. `);
  steps.push(
    {
      id: "similar",
      text: `Was it the tariff? What stayed in Rwanda ${moved(kept.raw)}. Over the same years, the middle one of ${kept.controls.length} similar countries imported ${against(kept.raw - kept.happened).much}.`,
      so: `Nine in ten of them stayed within ${times(kept.normal)} of that one, up or down. ${
        kept.clear
          ? "So normal ups and downs don’t explain what happened in Rwanda, which points to the tariff."
          : "What happened in Rwanda is no bigger than those normal ups and downs, so this can’t tell."
      }`,
      note: `Each line is one country’s imports against its own average in ${span(kept.baseYears)}. For Rwanda it is what stayed.`,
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
  return steps;
}

/** What is still open. */
export function unknowns(records: RwandaRecords): { text: string; sources?: Source[] }[] {
  const years = yearsOf(records);
  const in2015 = years.find((y) => y.year === 2015)!;
  const last = years.at(-1)!;
  const rounded = Math.round(last.stayed / 1000) * 1000;
  return [
    {
      text: "How much was smuggled. From March to May 2017, 80 tonnes of smuggled clothes were found, and from July to December 230 tonnes were seized.",
      sources: [SOURCES.smuggled, SOURCES.seized],
    },
    {
      text: "How much already went to DR Congo before 2016 without being recorded. If it was a lot, less stayed in Rwanda before the tariff than these records say, and the real fall was smaller.",
    },
    { text: `Why customs cleared ${amount(records.cleared[records.years.indexOf(2015)]!, "tonnes")} in 2015, when by the trade reports ${bare(in2015.stayed, "tonnes")} stayed.` },
    { text: `Why what stayed was back at about ${amount(rounded, "tonnes")} in ${last.year}.` },
    { text: "What the tariff did for Rwanda’s own clothing makers." },
  ];
}

/** Why the story ends where it does. */
export function leftOut(records: RwandaRecords, yearly: Yearly): string {
  const [first, second] = doubtfulYears(RWANDA) as [number, number];
  const own = records.imports[records.years.indexOf(first)]!;
  const world = yearly.usedInTonnes[RWANDA]![yearly.years.indexOf(first)]!;
  return `Rwanda’s figures for ${first} and ${second} disagree with its partners’, so they are left out. For ${first} Rwanda reported ${amount(own, "tonnes")} coming in. World trade records, which also use what its partners reported, have ${bare(world, "tonnes")}.`;
}
