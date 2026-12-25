// A country's own customs next to the totals here. BACI works out one figure for a route from what both sides reported, so
// its total for a country can be far from what that country counted itself. That does not say which of the two is right.

import { IMPOSSIBLE } from "./clean.ts";

/** What a country's own customs counted in all: thousand US dollars, and tonnes where they weighed it. */
export type OwnTotal = { value: number; tonnes?: number };
/** As it stands in the report. `impossible` is a price per kilo that can't be, so one of its two numbers is wrong. */
export type Reported = OwnTotal & { impossible?: boolean };

/** From less than half to more than twice. In between, the two are close enough to say nothing. */
export type Gap = "none" | "little" | "less" | "more";
export function gapOf(own: number, here: number): Gap | undefined {
  if (own > 2 * here) return "more";
  if (own >= here / 2) return undefined;
  return own === 0 ? "none" : own < here / 10 ? "little" : "less";
}

/**
 * What of a report can be held against the totals here. Of a report with an impossible price nobody can tell which number is
 * wrong, so it says nothing, unless both are less than half of what is here: then there is little in it either way.
 */
export function believable({ impossible, ...own }: Reported, here: Required<OwnTotal>): OwnTotal | undefined {
  // Rwanda's report for 2006 has eleven times the dollars that everybody else has, and no weight to check them with.
  if (own.tonnes === undefined && own.value > IMPOSSIBLE * here.value) return undefined;
  if (!impossible) return own;
  return own.value < here.value / 2 && own.tonnes! < here.tonnes / 2 ? { value: own.value } : undefined;
}
