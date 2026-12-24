// Groups that can change their rules together, and how a list of countries reads in a sentence.
import type { Country } from "../../../data/format.ts";
import { members } from "../../../model/eu.ts";
import { nameInSentence, plainName } from "../../places.ts";

export type Group = {
  /** Never looks like a country's id. */
  id: string;
  /** In the menu, and painted over the results. */
  name: string;
  /** Inside a sentence: "the European Union". */
  said: string;
  ids: string[];
  /** Who is counted, and on whose word. */
  about: string;
};

/** The last of the model's base years. Someone who joined during a year counts for all of it. */
export const EU = members(2023);

/** From the World Bank's tariff records: code P21 in data/trade-groups.csv, whose members got Kenya's and Tanzania's deals in 2021. */
const EAST_AFRICA = ["BDI", "KEN", "RWA", "TZA", "UGA"];

/**
 * Customs unions besides the EU, as the World Trade Organization lists them (rtais.wto.org). Members share one tariff on
 * goods from outside. West Africa's leaves out Mali, Burkina Faso and Niger, which quit in January 2025.
 */
export const UNIONS: { said: string; ids: string[]; precedent?: string }[] = [
  { said: "the East African Community", ids: EAST_AFRICA, precedent: "It did for Rwanda in 2016." },
  { said: "the Southern African Customs Union", ids: ["BWA", "LSO", "NAM", "SWZ", "ZAF"] },
  { said: "the Eurasian Economic Union", ids: ["ARM", "BLR", "KAZ", "KGZ", "RUS"] },
  { said: "the Central African customs union", ids: ["CAF", "CMR", "COG", "GAB", "GNQ", "TCD"] },
  { said: "the West African customs union", ids: ["BEN", "CIV", "GHA", "GIN", "GMB", "GNB", "LBR", "NGA", "SEN", "SLE", "TGO"] },
  { said: "the Gulf Cooperation Council", ids: ["ARE", "BHR", "KWT", "OMN", "QAT", "SAU"] },
];

/** The World Bank's regions, as countries.json names them. */
const REGIONS: Record<string, string> = {
  "Sub-Saharan Africa": "Sub-Saharan Africa",
  "Latin America & Caribbean": "Latin America and the Caribbean",
  "South Asia": "South Asia",
  "East Asia & Pacific": "East Asia and the Pacific",
  "Middle East, North Africa, Afghanistan & Pakistan": "Middle East, North Africa, Afghanistan and Pakistan",
  "Europe & Central Asia": "Europe and Central Asia",
  "North America": "North America",
};

/** Names such as "Netherlands Antilles (to 2010)" are for trade before the model's base years. */
export const isGone = (country: Country): boolean => country.name !== plainName(country);

/** Countries to pick from, by name. */
export const inAList = (places: Country[]): { id: string; name: string }[] =>
  places.filter((c) => !isGone(c)).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "en"));

export function groupsOf(countries: Country[]): Group[] {
  const known = new Set(countries.map((c) => c.id));
  const regions = Object.entries(REGIONS).map(([bank, name]): Group => {
    const ids = countries.filter((c) => c.region === bank && !isGone(c)).map((c) => c.id);
    const said = name.startsWith("Middle") ? `the ${name}` : name;
    return { id: `region:${bank}`, name, said, ids, about: `${ids.length} countries and territories, as the World Bank groups them.` };
  });
  return [
    {
      id: "group:EAC",
      name: "East African Community",
      said: "the East African Community",
      ids: EAST_AFRICA.filter((id) => known.has(id)),
      about: "Burundi, Kenya, Rwanda, Tanzania and Uganda, the members in the World Bank’s tariff records. South Sudan, DR Congo and Somalia joined later.",
    },
    {
      id: "group:EU",
      name: "European Union",
      said: "the European Union",
      ids: countries.filter((c) => EU.has(c.id)).map((c) => c.id),
      about: `Its ${EU.size} members in 2023. They share one tariff and don’t tax each other’s goods.`,
    },
    ...regions.sort((a, b) => a.name.localeCompare(b.name, "en")),
  ];
}

/** The group a list of countries is, if it is exactly one, in any order. */
export const groupOf = (ids: string[], groups: Group[]): Group | undefined => {
  const picked = new Set(ids);
  return groups.find((g) => g.ids.length === picked.size && g.ids.every((id) => picked.has(id)));
};

/** "Kenya", "Kenya and Uganda", "Kenya, Uganda, Tanzania and Burundi". */
export const inARow = (names: string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export type Naming = { byId: Map<string, Country>; groups: Group[] };

/** How a list of countries reads inside a sentence. More than four are counted instead of named. */
export function said(ids: string[], { byId, groups }: Naming): string {
  const names = ids.flatMap((id) => (byId.has(id) ? [nameInSentence(byId.get(id)!)] : []));
  return groupOf(ids, groups)?.said ?? (names.length > 4 ? `${names[0]} and ${names.length - 1} other countries` : inARow(names));
}

/** The name painted over the results. */
export function titled(ids: string[], { byId, groups }: Naming): string {
  const names = ids.flatMap((id) => (byId.has(id) ? [plainName(byId.get(id)!)] : []));
  return groupOf(ids, groups)?.name ?? (names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(" and "));
}
