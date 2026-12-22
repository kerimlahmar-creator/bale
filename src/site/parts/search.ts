// Finding a country by typing. "uk" should give the United Kingdom before Ukraine.
import type { Country } from "../../data/format.ts";
import { otherNames } from "../places.ts";

const plain = (text: string) => text.normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").toLowerCase().trim();

/**
 * Best matches first: one of its names in full, then names that start with it, then any word that does, then anywhere.
 * Empty text gives everyone.
 */
export function search<T extends Pick<Country, "id" | "name">>(countries: T[], typed: string): T[] {
  const want = plain(typed);
  if (!want) return countries;
  return countries
    .map((c) => {
      const names = [c.name, ...otherNames(c.id)].map(plain);
      const all = [...names, c.id.toLowerCase()].join(" ");
      const rank = names.includes(want) ? 0 : names[0]!.startsWith(want) ? 1 : ` ${all}`.includes(` ${want}`) ? 2 : all.includes(want) ? 3 : 9;
      return { c, rank };
    })
    .filter((r) => r.rank < 9)
    .sort((a, b) => a.rank - b.rank) // keeps the order of the list among equals
    .map((r) => r.c);
}
