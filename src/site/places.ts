// What the site knows about places beyond the data files: colors, short names, and years to be careful with.
import type { Country } from "../data/format.ts";
import type { Side } from "./link.ts";

/** The id used in links and menus for the whole world. */
export const WORLD = "world";

/** The years in public/data. CEPII says the newest one is often incomplete, so it is "not final". */
export const FIRST_YEAR = 1995;
export const LAST_YEAR = 2024;
export const LAST_FINAL_YEAR = 2023;

/** Names of the CSS variables in style.css. */
export type Color = "denim" | "plum" | "tarp" | "orange-sack" | "khaki" | "offcut" | "ink";
export const paint = (color: Color) => `var(--${color})`;

/** `bank` is the World Bank's name for the region, as in countries.json. */
export type Region = { bank: string; name: string; color: Color };

/** In the fixed order of the folds in a bale. The last one is everywhere outside the other five. */
export const REGIONS: Region[] = [
  { bank: "North America", name: "North America", color: "denim" },
  { bank: "Europe & Central Asia", name: "Europe and Central Asia", color: "plum" },
  { bank: "East Asia & Pacific", name: "East Asia and Pacific", color: "tarp" },
  { bank: "Middle East, North Africa, Afghanistan & Pakistan", name: "Middle East and Pakistan", color: "orange-sack" },
  { bank: "South Asia", name: "South Asia", color: "khaki" },
  { bank: "", name: "Elsewhere", color: "offcut" },
];
export const regionOf = (country: Country): Region => REGIONS.find((r) => r.bank === country.region) ?? REGIONS.at(-1)!;

/** What people type or expect to see. The first one is short enough for a tag. */
const ALSO: Record<string, string[]> = {
  ARE: ["UAE", "Emirates", "Dubai"],
  GBR: ["UK", "Great Britain", "England"],
  USA: ["US", "USA", "America"],
  BIH: ["Bosnia"],
  CAF: ["CAR"],
  CIV: ["", "Ivory Coast"],
  COD: ["", "DRC", "Democratic Republic of the Congo", "Zaire"],
  COG: ["", "Republic of the Congo", "Brazzaville"],
  CPV: ["", "Cape Verde"],
  CZE: ["", "Czech Republic"],
  KOR: ["S Korea", "Republic of Korea"],
  MKD: ["", "Macedonia"],
  MMR: ["", "Burma"],
  NLD: ["", "Holland"],
  PRK: ["N Korea", "DPRK"],
  SWZ: ["", "Swaziland"],
  TLS: ["", "East Timor"],
  TUR: ["", "Turkey"],
  ZA1: ["", "SACU"],
};
export const shortName = (country: Country): string => ALSO[country.id]?.[0] || country.name;
/** Other names that people type into the search box: "UK", "Ivory Coast". */
export const otherNames = (id: string): string[] => ALSO[id]?.filter(Boolean) ?? [];

/** "Serbia and Montenegro (to 2005)" without the years, for the big name on the page. */
export const plainName = (country: Country): string => country.name.replace(/ \(to \d+\)$/, "");

/** The name as it reads inside a sentence: "the United States", "Rwanda". */
export function nameInSentence(country: Country): string {
  const name = plainName(country);
  const the = /^(United|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros)\b|( Islands| islands| Republic| Territory| Territories| Union)$/;
  return the.test(name) ? `the ${name}` : name;
}
export const startSentence = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

/**
 * Years whose records look incomplete, for one side of a place's trade or for both. No sentence may rest on them.
 * Rwanda: 58 suppliers in 2022, then about 20 in 2023 and in 2024, and tonnes down by three quarters. Nobody has
 * explained it yet (docs/research/design-references.md, part 4).
 * US to Pakistan: 335,000 tonnes in 2023 and 52,000 in 2024, when Pakistan's own reports show many times more
 * (docs/research/trade-facts.md, section 4).
 */
const MISSING = "Most of what the United States shipped to Pakistan is missing from the records for 2024.";
const DOUBTFUL: Record<string, { years: number[]; side?: Side; note: string }> = {
  RWA: { years: [2023, 2024], note: "Rwanda’s records for 2023 and 2024 look incomplete." },
  USA: { years: [2024], side: "ships", note: MISSING },
  PAK: { years: [2024], side: "buys", note: MISSING },
};
const doubt = (place: string, side?: Side) => {
  const found = DOUBTFUL[place];
  return found && (!side || !found.side || found.side === side) ? found : undefined;
};
export const doubtfulYears = (place: string, side?: Side): number[] => doubt(place, side)?.years ?? [];
export const doubtfulNote = (place: string, side?: Side): string | undefined => doubt(place, side)?.note;

/**
 * Places that send on most of what they buy. Rwanda's own reports (public/data/rwanda.json) have more than half of
 * its imports going out again in every year since 2017, nearly all of it to DR Congo.
 */
const SENT_ON: Record<string, { since: number; to: string }> = { RWA: { since: 2017, to: "DR Congo" } };
export const sentOn = (place: string) => SENT_ON[place];

/** "2024, not final". A year is never shown without its warning. */
export function yearLabel(year: number, place = ""): string {
  if (doubtfulYears(place).includes(year)) return `${year}, looks incomplete`;
  return year > LAST_FINAL_YEAR ? `${year}, not final` : String(year);
}

/** Places that were counted under another name up to some year. The years are in data/baci-countries.csv. */
const COUNTED_IN: Record<string, { until: number; as: string }> = {
  BWA: { until: 1999, as: "ZA1" },
  LSO: { until: 1999, as: "ZA1" },
  NAM: { until: 1999, as: "ZA1" },
  SWZ: { until: 1999, as: "ZA1" },
  ZAF: { until: 1999, as: "ZA1" },
  LUX: { until: 1998, as: "BEL" },
  MNE: { until: 2005, as: "SCG" },
  SRB: { until: 2005, as: "SCG" },
  BES: { until: 2010, as: "ANT" },
  CUW: { until: 2010, as: "ANT" },
  SXM: { until: 2010, as: "ANT" },
  SSD: { until: 2011, as: "SDN" },
};
export const countedIn = (place: string) => COUNTED_IN[place];

/**
 * Does this place also resell? One rule for everyone, in the years shown: it buys and ships at least 1% of the
 * world's tonnes, and buys at least a third as much as it ships. Records can't show whether they are the same clothes.
 */
export const alsoResells = (bought: number, shipped: number, world: number): boolean =>
  Math.min(bought, shipped) >= world / 100 && bought >= shipped / 3;
