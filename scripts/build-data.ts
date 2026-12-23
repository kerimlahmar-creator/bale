// Turns the CSV files in data/ into the small files the site loads from public/data/.
//   npm run data
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import { repairWeights, type RawFlow } from "../src/data/clean.ts";
import { encodeFlows, type Country, type RwandaRecords, type Yearly } from "../src/data/format.ts";
import { presentDuties } from "./present-duties.ts";

const require = createRequire(import.meta.url);
const iso = require("i18n-iso-countries") as { alpha3ToNumeric(code: string): string | undefined };

const read = (file: string) => readFileSync(`data/${file}`, "utf8").trim().split("\n").slice(1);

/** BACI's own codes that are not ISO codes, or that no longer exist: [name, id of the outline to use]. */
const SPECIAL: Record<string, [string, string | null]> = {
  S19: ["Taiwan", "158"], // BACI's "Other Asia, not elsewhere specified", which is nearly all Taiwan
  ZA1: ["Southern African Customs Union (to 1999)", null],
  SCG: ["Serbia and Montenegro (to 2005)", null],
  ANT: ["Netherlands Antilles (to 2010)", null],
  PUS: ["US Pacific islands", null],
};
/** Places too small for the map file, or without an outline of their own. */
const POINTS: Record<string, [number, number]> = {
  CXR: [-10.5, 105.7], CCK: [-12.2, 96.8], MYT: [-12.8, 45.2], GIB: [36.1, -5.4], ANT: [12.2, -69.0],
  BES: [12.2, -68.3], ZA1: [-29.0, 25.0], TKL: [-9.2, -171.8], TUV: [-8.5, 179.2], PUS: [19.3, 166.6],
  SCG: [44.0, 20.8],
};
/** Places the World Bank does not list, and a country in the same region. */
const ALONGSIDE: Record<string, string> = {
  S19: "JPN", ZA1: "ZAF", SCG: "SRB", ANT: "CUW", PUS: "GUM", CXR: "AUS", CCK: "AUS", MYT: "MDG", BES: "CUW", TKL: "NZL",
  COK: "NZL", NIU: "NZL", WLF: "FJI", NFK: "AUS", AIA: "ATG", MSR: "ATG", BLM: "ATG", SPM: "CAN", FLK: "ARG", SHN: "ZAF",
  ESH: "MAR", ATF: "AUS", IOT: "MDV", PCN: "NZL",
};
/** Plain names where BACI's are abbreviated or dated. */
const NAMES: Record<string, string> = JSON.parse(readFileSync("scripts/country-names.json", "utf8"));
const REGIONS: Record<string, string> = JSON.parse(readFileSync("data/regions.json", "utf8"));

// ---- Trade --------------------------------------------------------------------------------------
const codes = new Map(read("baci-countries.csv").map((l) => {
  const cells = l.split(",");
  return [cells[0]!, { iso3: cells.at(-1)!.trim(), name: cells.slice(1, -2).join(",").replaceAll('"', "") }];
}));
const id = (code: string) => {
  const found = codes.get(code)?.iso3;
  if (!found) throw new Error(`BACI country ${code} has no code`);
  return found;
};

const merged = new Map<string, RawFlow>(); // two BACI codes can share an ISO code (Sudan before 2011)
for (const line of read("used-clothing-flows.csv")) {
  const [t, i, j, v, q] = line.split(",") as [string, string, string, string, string];
  const flow = { year: +t, from: id(i), to: id(j), value: +v, tonnes: q === "" ? 0 : +q };
  const key = `${t} ${flow.from} ${flow.to}`;
  const old = merged.get(key);
  if (old) {
    old.value += flow.value;
    old.tonnes += flow.tonnes;
  } else merged.set(key, flow);
}
const byYear = Map.groupBy(merged.values(), (f) => f.year);
const repaired = Map.groupBy(repairWeights([...merged.values()]), (f) => f.year);
const years = [...byYear.keys()].sort();

// ---- Countries ----------------------------------------------------------------------------------
type Ring = [number, number][];
const world = JSON.parse(readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"));
const shapes = feature(world, world.objects.countries) as unknown as {
  features: { id?: string; geometry: { type: string; coordinates: unknown } }[];
};
/** Area and middle of a ring in degrees. Good enough to place a dot. */
function middle(outline: Ring) {
  // Russia and Fiji cross the 180° line, where longitude jumps. Keep each point next to the last.
  let turn = 0;
  const ring = outline.map(([lon, lat], n): [number, number] => {
    const step = n ? lon - outline[n - 1]![0] : 0;
    if (Math.abs(step) > 180) turn -= Math.sign(step) * 360;
    return [lon + turn, lat];
  });
  let area = 0, x = 0, y = 0;
  for (let n = 0; n + 1 < ring.length; n++) {
    const [ax, ay] = ring[n]!, [bx, by] = ring[n + 1]!;
    const cross = ax * by - bx * ay;
    area += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  }
  return { area: Math.abs(area / 2), lon: ((x / (3 * area) + 540) % 360) - 180, lat: y / (3 * area) };
}
const centre = new Map<string, { area: number; lat: number; lon: number }>();
for (const s of shapes.features) {
  if (!s.id) continue;
  const parts = (s.geometry.type === "Polygon" ? [s.geometry.coordinates] : s.geometry.coordinates) as Ring[][];
  const biggest = parts.map((p) => middle(p[0]!)).sort((a, b) => b.area - a.area)[0]!;
  // The map gives Australia's number to a reef in the Timor Sea as well, so the larger shape keeps it.
  if (biggest.area > (centre.get(s.id)?.area ?? 0)) centre.set(s.id, biggest);
}

const ids = [...new Set([...merged.values()].flatMap((f) => [f.from, f.to]))].sort();
if (ids.length > 255) throw new Error("Too many countries for one byte each");
const nameOf = new Map([...codes.values()].map((c) => [c.iso3, c.name]));
const countries: Country[] = ids.map((c) => {
  const shape = c in SPECIAL ? SPECIAL[c]![1] : (iso.alpha3ToNumeric(c) ?? null);
  const at = POINTS[c] ? { lat: POINTS[c][0], lon: POINTS[c][1] } : shape ? centre.get(shape) : undefined;
  if (!at) throw new Error(`No place on the map for ${c}`);
  return {
    id: c,
    name: SPECIAL[c]?.[0] ?? NAMES[c] ?? nameOf.get(c)!,
    lat: +at.lat.toFixed(2),
    lon: +at.lon.toFixed(2),
    region: REGIONS[c] ?? REGIONS[ALONGSIDE[c] ?? ""] ?? "Other",
    shape: shape && centre.has(shape) ? shape : null,
  };
});
const index = new Map(ids.map((c, n) => [c, n]));

// ---- Yearly numbers -----------------------------------------------------------------------------
const row = () => years.map(() => 0);
const gaps = () => years.map((): number | null => null);
const yearly: Yearly = {
  years, population: {}, incomePerPerson: {}, newClothing: {}, newClothingTonnes: {},
  usedInValue: {}, usedInTonnes: {}, usedOutValue: {}, usedOutTonnes: {},
};
const at = new Map(years.map((y, n) => [y, n]));

mkdirSync("public/data/flows", { recursive: true });
const report: string[] = ["year,flows,value_kusd,tonnes_in_baci,tonnes_after_cleaning,weights_replaced,share_of_value_replaced"];
for (const year of years) {
  const raw = byYear.get(year)!;
  const flows = repaired.get(year)!.sort((a, b) => b.value - a.value);
  const n = at.get(year)!;
  for (const f of flows) {
    (yearly.usedOutValue[f.from] ??= row())[n]! += f.value;
    (yearly.usedOutTonnes[f.from] ??= row())[n]! += f.tonnes;
    (yearly.usedInValue[f.to] ??= row())[n]! += f.value;
    (yearly.usedInTonnes[f.to] ??= row())[n]! += f.tonnes;
  }
  const sum = (list: { value: number; tonnes: number }[], key: "value" | "tonnes") => list.reduce((a, f) => a + f[key], 0);
  const replaced = flows.filter((f) => f.replaced);
  report.push([year, flows.length, sum(raw, "value").toFixed(0), sum(raw, "tonnes").toFixed(0), sum(flows, "tonnes").toFixed(0),
    replaced.length, (sum(replaced, "value") / sum(flows, "value")).toFixed(4)].join(","));
  writeFileSync(`public/data/flows/${year}.bin`, new Uint8Array(encodeFlows({
    year,
    from: Uint8Array.from(flows, (f) => index.get(f.from)!),
    to: Uint8Array.from(flows, (f) => index.get(f.to)!),
    value: Float32Array.from(flows, (f) => f.value),
    tonnes: Float32Array.from(flows, (f) => f.tonnes),
  })));
}
for (const line of read("importer-year.csv")) {
  const [t, j, value, tonnes] = line.split(",") as string[];
  const c = codes.get(j!)?.iso3;
  if (!c || !index.has(c)) continue;
  const n = at.get(+t!)!;
  const v = (yearly.newClothing[c] ??= gaps());
  const q = (yearly.newClothingTonnes[c] ??= gaps());
  v[n] = (v[n] ?? 0) + +value!;
  q[n] = (q[n] ?? 0) + +tonnes!;
}
for (const line of read("world-bank.csv")) {
  const [c, t, population, income] = line.split(",") as string[];
  const n = at.get(+t!);
  if (n === undefined || !index.has(c!)) continue;
  if (population) (yearly.population[c!] ??= gaps())[n] = +population;
  if (income) (yearly.incomePerPerson[c!] ??= gaps())[n] = Math.round(+income);
}
for (const table of Object.values(yearly)) {
  if (Array.isArray(table)) continue;
  for (const list of Object.values(table)) list.forEach((x, n) => (list[n] = x === null ? null : (Math.round(x * 10) / 10) as never));
}

// Rwanda's own reports of what came in and what went on to its neighbors, and its customs' count of clothes cleared
// into the country (trade ministry paper of December 2022, page 51 of the PDF; it stops in 2021).
const cleared = new Map(read("rwanda-customs-count.csv").map((line) => line.split(",").map(Number) as [number, number]));
const rwanda: RwandaRecords = { years: [], imports: [], exports: [], toCongo: [], cleared: [] };
for (const line of read("rwanda-own-records.csv")) {
  const [year = 0, imports = 0, exports = 0, toCongo = 0] = line.split(",").map(Number);
  rwanda.years.push(year);
  rwanda.imports.push(imports);
  rwanda.exports.push(exports);
  rwanda.toCongo.push(toCongo);
  rwanda.cleared.push(cleared.get(year) ?? null);
}

writeFileSync("public/data/rwanda.json", JSON.stringify(rwanda));
writeFileSync("public/data/countries.json", JSON.stringify(countries));
writeFileSync("public/data/duties.json", JSON.stringify(presentDuties(countries.map((c) => c.id))));
writeFileSync("public/data/yearly.json", JSON.stringify(yearly));
writeFileSync("data/cleaning-report.csv", report.join("\n") + "\n");
writeFileSync("public/data/world.json", readFileSync("node_modules/world-atlas/countries-50m.json"));
console.log(`${countries.length} countries, ${years.length} years, ${merged.size} flows`);
