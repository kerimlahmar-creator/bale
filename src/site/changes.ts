// How a change is written, and where it goes on the doubling axis. A change is ln(new tonnes / old tonnes) everywhere on
// the scorecard, so that halving and doubling are equally far from "No change": docs/MODEL.md, section 10.

/** Doublings on each side of "No change". A little past the last label, so that it has room. */
export const REACH = 2.35;
export const TICKS = [
  { at: -2, name: "¼" },
  { at: -1, name: "Half" },
  { at: 0, name: "No change" },
  { at: 1, name: "Double" },
  { at: 2, name: "4 times" },
];
/** Where a change goes along `length` pixels, with "No change" in the middle. */
export const spot = (x: number, length: number, reach = REACH): number => (length / 2) * (1 + x / Math.LN2 / reach);

/** Trade below 1% counts as 1% on the scorecard, because zero has no logarithm. */
const FLOOR = 0.01;
export const changeFrom = (before: number, after: number): number => Math.log(Math.max(after / before, FLOOR));

const isBig = (x: number) => Math.exp(x) >= 2;
export const times = (x: number): string => `${Math.exp(x).toFixed(1)} times`;
/** In percent of what it was: "37%", "1,013%". */
export const ofBefore = (x: number): string => `${Math.round(100 * Math.exp(x)).toLocaleString("en-US")}%`;
/** In whole percent. For the reason above, nothing falls by all of it. */
const percentOf = (x: number) => Math.max(-99, Math.round((Math.exp(x) - 1) * 100));

/** For labels and tables: "−48%", "+14%", "2.3 times". */
export function change(x: number): string {
  if (isBig(x)) return times(x);
  const percent = percentOf(x);
  return percent === 0 ? "0%" : `${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`;
}
/** For sentences: "48% less" goes with "than", and "2.3 times as much" with "as". */
export function against(x: number): { much: string; than: "than" | "as" } {
  if (isBig(x)) return { much: `${times(x)} as much`, than: "as" };
  const percent = percentOf(x);
  return percent === 0 ? { much: "about as much", than: "as" } : { much: `${Math.abs(percent)}% ${percent > 0 ? "more" : "less"}`, than: "than" };
}
/** For sentences: "fell by 48%", "rose to 2.3 times as much", "hardly changed". */
export function moved(x: number): string {
  if (isBig(x)) return `rose to ${times(x)} as much`;
  const percent = percentOf(x);
  return percent === 0 ? "hardly changed" : `${percent > 0 ? "rose" : "fell"} by ${Math.abs(percent)}%`;
}

/** The same for years with gaps: "2011 to 2014, 2016 and 2018". */
export function spans(years: number[]): string {
  const runs: number[][] = [];
  for (const year of [...years].sort((a, b) => a - b)) {
    if (runs.at(-1)?.at(-1) === year - 1) runs.at(-1)!.push(year);
    else runs.push([year]);
  }
  const each = runs.flatMap((run) => (run.length > 2 ? [span(run)] : run.map(String)));
  return each.length > 1 ? `${each.slice(0, -1).join(", ")} and ${each.at(-1)}` : (each[0] ?? "");
}
/** "2017 to 2019", "2022 and 2023" or "2017". */
export const span = (years: number[]): string => (years.length > 2 ? `${years[0]} to ${years.at(-1)}` : years.join(" and "));
