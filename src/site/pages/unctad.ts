// What the United Nations' trade body has for the same trade. It starts from the same records, but adjusts figures that
// look odd, so its numbers can be far from ours. The foot of every page links to its map, so two pages say how far.
import type { Source } from "../../data/scorecard.ts";

export const MAP: Source = { title: "UNCTAD’s map", url: "https://unctad-ted.github.io/SHC-trade-visualization/" };
export const TONNES: Source = { title: "The tonnes behind the map (a JSON file)", url: `${MAP.url}data/weight/bilateral_history.json` };

/** Its tonnes, added up from that file on December 22, 2026: all that came into Rwanda in a year. */
export const INTO_RWANDA = { 2015: 17_686, 2017: 15_328 };
/** The years that the policy lab starts from, and the tonnes that came in during an average one of them. */
export const YEARS = [2021, 2022, 2023];
export const COMING_IN = [
  { name: "the whole world", id: undefined, tonnes: 4_775_198 },
  { name: "Pakistan", id: "PAK", tonnes: 503_032 },
  { name: "Uganda", id: "UGA", tonnes: 45_184 },
  { name: "Kenya", id: "KEN", tonnes: 180_054 },
  { name: "Nigeria", id: "NGA", tonnes: 13_222 },
];
