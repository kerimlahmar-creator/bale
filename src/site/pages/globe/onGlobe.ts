// What the globe shows for a place, and for the world: which arrows, which names, and what the line under it says.
import type { Atlas } from "../../data.ts";
import { history } from "../../data.ts";
import type { PlaceFacts, WorldFacts } from "../../facts.ts";
import type { GlobeName, Route, Scale } from "../../globe/Globe.tsx";
import { share } from "../../numbers.ts";
import { alsoResells, regionOf, shortName, WORLD } from "../../places.ts";
import { NAMED } from "../../rows.ts";

export type OnGlobe = { routes: Route[]; names: GlobeName[]; scale: Scale; caption: string };

/** Names go on suppliers above this share of the trade. A phone has room for fewer. */
const NAME_ABOVE = { phone: 0.04, desktop: 0 };
/**
 * One scale for every year of a place, so that a thicker arrow always means more. An arrow with all of its largest year
 * would be 15.5 px wide. In the world view, 5.6 px stand for 7% of the largest year, because no route has ever had more.
 */
const largestYear = (history: { amount: number }[]) => Math.max(...history.map((h) => h.amount));
const shown = (year: number) => `Arrows show ${year} and point to the buyer.`;
const COUNT = ["No", "Its only", "Both", "All three", "All four", "All five", "All six", "All seven", "All eight"];

function named(atlas: Atlas, id: string, year: number): GlobeName {
  const at = (place: string, side: "buys" | "ships") => history(atlas, place, side, "tonnes").find((h) => h.year === year)?.amount ?? 0;
  return { id, text: shortName(atlas.byId.get(id)!), ring: alsoResells(at(id, "buys"), at(id, "ships"), at(WORLD, "buys")) };
}

export function placeOnGlobe(atlas: Atlas, { country, side, years, partners, totals, history: all }: PlaceFacts, phone: boolean): OnGlobe {
  const last = years.length - 1;
  const year = years[last]!;
  const whole = totals[last]!;
  const big = partners.slice(0, NAMED);
  const buys = side === "buys";
  const routes = big
    .filter((p) => p.amounts[last]! > 0)
    .map((p): Route => {
      const [from, to] = buys ? [p.country, country] : [country, p.country];
      return { id: p.country.id, from: from.id, to: to.id, amount: p.amounts[last]!, color: regionOf(from).color };
    });
  const least = NAME_ABOVE[phone ? "phone" : "desktop"];
  const names = [...routes].sort((a, b) => b.amount - a.amount).map((r) => ({ ...named(atlas, r.id, year), small: r.amount / whole <= least }));

  const who = buys ? "suppliers" : "buyers";
  const carried = share(routes.reduce((sum, r) => sum + r.amount, 0) / whole);
  const set = partners.length > NAMED ? `The ${NAMED} largest ${who}` : partners.length === 1 ? `Its only ${who.slice(0, -1)}` : `${COUNT[partners.length]} ${who}`;
  const over = years.length > 1 ? (partners.length > NAMED ? " over both years" : " in both years") : "";
  const caption = `${shown(year)} ${set}${over}${partners.length > NAMED ? `, with ${carried} of the ${years.length > 1 ? `${year} ` : ""}total` : ""}.`;
  return { routes, names, scale: { amount: largestYear(all), width: 15.5 }, caption: routes.length ? caption : "" };
}

export function worldOnGlobe(atlas: Atlas, { years, routes: all, totals, unit, history: every }: WorldFacts, phone: boolean): OnGlobe {
  const last = years.length - 1;
  const year = years[last]!;
  const largest = all.slice(0, phone ? 40 : 80).filter((r) => r.amounts[last]! > 0);
  const routes = largest.map((r): Route => ({ id: `${r.from.id}-${r.to.id}`, from: r.from.id, to: r.to.id, amount: r.amounts[last]!, color: regionOf(r.from).color }));
  const world = history(atlas, WORLD, "buys", "tonnes").find((h) => h.year === year)!.amount;
  const part = (id: string) => Math.max(...(["buys", "ships"] as const).map((side) => (history(atlas, id, side, "tonnes").find((h) => h.year === year)?.amount ?? 0) / world));
  const names = [...new Set(routes.flatMap((r) => [r.from, r.to]))]
    .map((id) => ({ id, part: part(id) }))
    .filter((p) => p.part > (phone ? 0.08 : 0.04))
    .sort((a, b) => b.part - a.part)
    .map((p) => named(atlas, p.id, year));
  const carried = share(routes.reduce((sum, r) => sum + r.amount, 0) / totals[last]!);
  const caption = `${shown(year)} These ${routes.length} routes carry ${carried} of the ${unit === "tonnes" ? "tonnes" : "dollars"}.`;
  return { routes, names, scale: { amount: largestYear(every) * 0.07, width: 5.6 }, caption };
}
