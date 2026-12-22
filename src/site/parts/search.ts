// Finding a country by typing. "india" should give India before the British Indian Ocean Territory.
import type { Country } from "../../data/format.ts";
import { searchText } from "../places.ts";

const plain = (text: string) => text.normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").toLowerCase().trim();

/** Best matches first: names that start with it, then any word that does, then anywhere. Empty text gives everyone. */
export function search<T extends Pick<Country, "id" | "name">>(countries: T[], typed: string): T[] {
  const want = plain(typed);
  if (!want) return countries;
  return countries
    .map((c) => {
      const all = plain(searchText(c as unknown as Country));
      const name = plain(c.name);
      const rank = name === want ? 0 : name.startsWith(want) ? 1 : ` ${all}`.includes(` ${want}`) ? 2 : all.includes(want) ? 3 : 9;
      return { c, rank };
    })
    .filter((r) => r.rank < 9)
    .sort((a, b) => a.rank - b.rank) // keeps the order of the list among equals
    .map((r) => r.c);
}
