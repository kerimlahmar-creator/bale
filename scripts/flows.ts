// Reads BACI's rows from data/, who reported each year, and the odd weights that no customs office is behind.
import { readFileSync } from "node:fs";
import { IMPOSSIBLE, nameOf, weightedMedian, type RawFlow } from "../src/data/clean.ts";
import type { Reported } from "../src/data/own.ts";
import { groupBy } from "../src/model/group.ts";

const read = (file: string) => readFileSync(`data/${file}`, "utf8").trim().split("\n").slice(1);

/** BACI's country numbers. Two numbers can share an ISO code, such as Sudan's before and after 2011. */
export const codes = new Map(read("baci-countries.csv").map((l) => {
  const cells = l.split(",");
  return [cells[0]!, { iso3: cells.at(-1)!.trim(), name: cells.slice(1, -2).join(",").replaceAll('"', "") }];
}));
const id = (code: string) => {
  const found = codes.get(code)?.iso3;
  if (!found) throw new Error(`BACI country ${code} has no code`);
  return found;
};

/** One row for each year, exporter and importer. */
export function readFlows(): RawFlow[] {
  const merged = new Map<string, RawFlow>();
  for (const line of read("used-clothing-flows.csv")) {
    const [t, i, j, v, q] = line.split(",") as [string, string, string, string, string];
    const flow = { year: +t, from: id(i), to: id(j), value: +v, tonnes: q === "" ? 0 : +q };
    const old = merged.get(nameOf(flow));
    if (old) {
      old.value += flow.value;
      old.tonnes += flow.tonnes;
    } else merged.set(nameOf(flow), flow);
  }
  return [...merged.values()];
}

/** The years for which each place reported its own trade, from data/trade-reports.csv: "RUS,1996-2021". */
export function readReported(): Map<string, Set<number>> {
  const span = (run: string) => {
    const [first, last = first] = run.split("-").map(Number) as [number, number?];
    return Array.from({ length: last - first + 1 }, (_, n) => first + n);
  };
  return new Map(read("trade-reports.csv").map((l) => l.split(",") as [string, string]).map(([place, runs]) => [place, new Set(runs.split(" ").flatMap(span))]));
}

/** What a report has on one side of a country's trade: see scripts/fetch-sides.mjs. Without "used" or "none" it has no count of used clothes. */
type Has = "used" | "none" | "chapter" | "side";
/** What each report has on either side, by "2013 IRQ": data/reported-sides.csv. */
export const readSides = (): Map<string, Record<"usedIn" | "usedOut", Has>> =>
  new Map(read("reported-sides.csv").map((l) => l.split(",") as [string, string, Has, Has]).map(([year, country, usedIn, usedOut]) => [`${year} ${country}`, { usedIn, usedOut }]));

/**
 * What each country's own customs counted in all, by "2022 AGO": data/own-totals.csv. A report without used clothes in it counts
 * none if it has other goods of their chapter on that side, and says nothing if it hasn't: Iraq's for 2013 has only what it shipped.
 * One that came too late for BACI (`readLate`) counts for what is in it, because BACI's figure is then the partners' alone. What
 * `judgeWeights` calls an impossible price is marked, in either direction: Mozambique's 2019 has 35 million tonnes.
 */
export function readOwn(): Record<"usedIn" | "usedOut", Map<string, Reported>> {
  const normal = new Map([...groupBy(readFlows().filter((f) => f.tonnes > 0 && f.value > 0), (f) => f.year)]
    .map(([year, list]) => [year, weightedMedian(list.map((f) => ({ x: f.value / f.tonnes, w: f.value })))]));
  const lines = new Map(read("own-totals.csv").map((l) => l.split(",")).map(([year, country, ...cells]) => [`${year} ${country}`, cells]));
  const own = { usedIn: new Map<string, Reported>(), usedOut: new Map<string, Reported>() };
  const [inTime, late, sides] = [readReported(), readLate(), readSides()];
  for (const country of new Set([...inTime.keys(), ...late.keys()])) {
    for (const year of [...(inTime.get(country) ?? []), ...(late.get(country) ?? [])]) {
      const cells = lines.get(`${year} ${country}`) ?? [];
      const has = sides.get(`${year} ${country}`);
      for (const [way, value, tonnes] of [["usedIn", cells[0], cells[1]], ["usedOut", cells[2], cells[3]]] as const) {
        // The two tables check each other, so that a line that gets lost can't turn into a country that bought nothing.
        if (Boolean(Number(value)) !== (has?.[way] === "used")) throw new Error(`data/own-totals.csv and data/reported-sides.csv disagree about ${country} in ${year}. Run scripts/fetch-sides.mjs`);
        // A report that is this new may still be without a part of the trade, so nothing in it is no answer.
        if (!Number(value) && (has?.[way] !== "none" || late.get(country)?.has(year))) continue;
        const times = Number(value) / Number(tonnes) / (normal.get(year) ?? 1);
        const impossible = Number(tonnes) > 0 && !(times > 1 / IMPOSSIBLE && times < IMPOSSIBLE);
        own[way].set(`${year} ${country}`, { value: Number(value || 0), ...((tonnes || !value) && { tonnes: Number(tonnes || 0) }), ...(impossible && { impossible }) });
      }
    }
  }
  return own;
}

/** The years whose report reached the UN too late for BACI 202601. It is in data/own-totals.csv, and data/trade-reports.csv is without it. */
export function readLate(): Map<string, Set<number>> {
  const inTime = readReported();
  const lines = read("own-totals.csv").map((l) => l.split(",") as [string, string]).filter(([year, country]) => !inTime.get(country)?.has(Number(year)));
  return new Map([...groupBy(lines, ([, country]) => country)].map(([country, list]) => [country, new Set(list.map(([year]) => Number(year)))]));
}

/** The odd weights that nobody weighed, or that a customs office's own weighing contradicts: data/weights-checked.csv. */
export const readUnbacked = () =>
  new Set(read("weights-checked.csv").map((l) => l.split(",")).filter((c) => c.at(-1) === "replace").map(([t, i, j]) => `${t} ${i} ${j}`));
