// Reads BACI's rows from data/, who reported each year, and the odd weights that no customs office is behind.
import { readFileSync } from "node:fs";
import { nameOf, type RawFlow } from "../src/data/clean.ts";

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

/** The odd weights that nobody weighed, or that a customs office's own weighing contradicts: data/weights-checked.csv. */
export const readUnbacked = () =>
  new Set(read("weights-checked.csv").map((l) => l.split(",")).filter((c) => c.at(-1) === "replace").map(([t, i, j]) => `${t} ${i} ${j}`));
