// The view and its address. Everything on the globe page is in the link, so every view can be sent to someone.
import type { Unit } from "./numbers.ts";
import { FIRST_YEAR, LAST_FINAL_YEAR, LAST_YEAR, WORLD } from "./places.ts";

/** Buys: the folds are suppliers. Ships: the folds are buyers. */
export type Side = "buys" | "ships";

export type View = {
  /** A country's id, or WORLD. */
  place: string;
  /** One year, or the earlier and the later of two. */
  years: number[];
  /** Left out: whichever is larger for this place. */
  side?: Side;
  unit: Unit;
};

export const HOME = "RWA";
/** Rwanda opens on the years around its tariff. Everything else opens on the newest year that is final. */
const startYears = (place: string) => (place === HOME ? [2015, 2017] : [LAST_FINAL_YEAR]);
export const start = (place: string): View => ({ place, years: startYears(place), unit: "tonnes" });

const same = (a: number[], b: number[]) => a.join() === b.join();

/** In order, inside the data, and never the same year twice. */
export function tidyYears(years: number[]): number[] {
  const inside = years.filter((y) => Number.isInteger(y) && y >= FIRST_YEAR && y <= LAST_YEAR);
  return [...new Set(inside)].sort((a, b) => a - b).slice(0, 2);
}

/** Reads `?place=RWA&years=2015-2017`. Anything it does not know is ignored, so a mistyped link still opens. */
export function readLink(search: string, knows: (id: string) => boolean = (id) => /^[A-Z][A-Z0-9]{2}$/.test(id)): View {
  const asked = new URLSearchParams(search);
  const place = asked.get("place") ?? HOME;
  const view = start(place === WORLD || knows(place) ? place : HOME);
  const years = tidyYears((asked.get("years") ?? "").split("-").map(Number));
  if (years.length) view.years = years;
  const side = asked.get("side");
  if (side === "buys" || side === "ships") view.side = side;
  if (asked.get("unit") === "dollars") view.unit = "dollars";
  return view;
}

/** Only what differs from the start goes in the link. */
export function writeLink(view: View): string {
  const parts: string[] = [];
  if (view.place !== HOME) parts.push(`place=${view.place}`);
  if (!same(view.years, startYears(view.place))) parts.push(`years=${view.years.join("-")}`);
  if (view.side) parts.push(`side=${view.side}`);
  if (view.unit === "dollars") parts.push("unit=dollars");
  return parts.length ? `?${parts.join("&")}` : "";
}

/**
 * Another place, same years, so that neighbors can be compared. One exception: from the untouched first view the
 * world opens on its own year, because 2015 and 2017 belong to Rwanda's story.
 */
export function goTo(view: View, place: string): Partial<View> {
  const untouched = view.place === HOME && same(view.years, startYears(HOME));
  return { place, years: place === WORLD && untouched ? startYears(WORLD) : view.years, side: undefined };
}
