// Turns the CSV files in data/ into the small files the site loads from public/data/.
//   npm run data
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import { repairWeights, type CleanFlow } from "../src/data/clean.ts";
import { encodeFlows, type Country, type RwandaRecords, type Yearly } from "../src/data/format.ts";
import { believable, gapOf } from "../src/data/own.ts";
import { codes, readFlows, readLate, readOwn, readReported, readSides, readUnbacked } from "./flows.ts";
import { presentDuties } from "./present-duties.ts";
import { groupBy } from "../src/model/group.ts";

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
const flows = readFlows();
const byYear = groupBy(flows, (f) => f.year);
const repaired = groupBy(repairWeights(flows, readUnbacked()), (f) => f.year);
const years = [...byYear.keys()].sort();
/** What each report has on either side of a country's trade, by "2013 IRQ". */
const inReport = readSides();
const lacksSide = (year: number | string, id: string, way: "usedIn" | "usedOut") => !["used", "none", undefined].includes(inReport.get(`${year} ${id}`)?.[way]);
/** Whose own list falls short, by year, seller and buyer: `Flows.unlisted`. A route that is not here is on both. */
const unlisted = new Map<string, number>();
const NEITHER = 5;
for (const [side, mark] of [["buyers", 3], ["sellers", 1]] as const) {
  for (const line of read(`${side}-lists.csv`)) {
    const [year, who, ...short] = line.split(",") as [string, string, ...string[]];
    // Without that side of its trade in the report, there is no list to look at.
    if (lacksSide(year, who, side === "sellers" ? "usedOut" : "usedIn")) continue;
    short.forEach((others, n) => others.split(" ").filter(Boolean).forEach((other) => {
      const route = side === "sellers" ? `${year}-${who}-${other}` : `${year}-${other}-${who}`;
      unlisted.set(route, unlisted.has(route) ? NEITHER : mark + n);
    }));
  }
}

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

const ids = [...new Set(flows.flatMap((f) => [f.from, f.to]))].sort();
if (ids.length > 255) throw new Error("Too many countries for one byte each");
const nameOf = new Map([...codes.values()].map((c) => [c.iso3, c.name]));
/** The years in which a place traded and sent no report. */
const reported = readReported();
const traded = groupBy(flows.flatMap((f) => [{ id: f.from, year: f.year }, { id: f.to, year: f.year }]), (x) => x.id);
/** Country, note, source. A note with a comma in it stands in quotes. */
const bans = new Map(read("bans.csv").map((line) => line.match(/^([A-Z]{3}),(?:"([^"]+)"|([^,]*)),/)!).map(([, id = "", quoted, plain]) => [id, quoted ?? plain ?? ""]));
const unreported = (c: string) => [...new Set(traded.get(c)!.map((x) => x.year))].filter((y) => !reported.get(c)?.has(y)).sort();
/** The years of these whose report has come since. */
const late = readLate();
const cameLate = (c: string) => unreported(c).filter((y) => late.get(c)?.has(y));
/** The years of a report without one side of its trade, although the partners have something there. */
const sideOf = { usedIn: groupBy(flows, (f) => f.to), usedOut: groupBy(flows, (f) => f.from) };
const gapsOf = (c: string, way: "usedIn" | "usedOut") =>
  [...new Set(sideOf[way].get(c)?.map((f) => f.year))].filter((y) => reported.get(c)?.has(y) && lacksSide(y, c, way)).sort();
const gaps = new Map(ids.map((c) => {
  const [buys, ships] = [gapsOf(c, "usedIn"), gapsOf(c, "usedOut")];
  return [c, { ...(buys.length && { buys }), ...(ships.length && { ships }) }];
}));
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
    ...(unreported(c).length && { unreported: unreported(c) }),
    ...(cameLate(c).length && { late: cameLate(c) }),
    ...(Object.keys(gaps.get(c)!).length && { gaps: gaps.get(c)! }),
    ...(bans.has(c) && { ban: bans.get(c)! }),
  };
});
const index = new Map(ids.map((c, n) => [c, n]));

// ---- Yearly numbers -----------------------------------------------------------------------------
const row = () => years.map(() => 0);
const yearly: Yearly = { years, usedInValue: {}, usedInTonnes: {}, usedOutValue: {}, usedOutTonnes: {}, estimated: { usedIn: {}, usedOut: {} }, unlisted: { seller: [], buyer: [], silent: [] }, own: { usedIn: {}, usedOut: {} } };
const at = new Map(years.map((y, n) => [y, n]));
/** From this share of a country's tonnes on, the site says that they are partly an estimate. */
const A_LOT = 1 / 4;

/** What is on nobody's list, by "2017 TJK". */
const nobodys = { usedIn: new Map<string, CleanFlow[]>(), usedOut: new Map<string, CleanFlow[]>() };
const sum = (list: { value: number; tonnes: number }[], key: "value" | "tonnes") => list.reduce((a, f) => a + f[key], 0);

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
  const replaced = flows.filter((f) => f.replaced);
  const lacks = (f: { from: string; to: string }) => unlisted.get(`${year}-${f.from}-${f.to}`) ?? 0;
  for (const [who, marks] of [["seller", [1, 2, NEITHER]], ["buyer", [3, 4, NEITHER]]] as const) {
    const short = flows.filter((f) => marks.some((mark) => mark === lacks(f)));
    if (!short.length) throw new Error(`data/${who}s-lists.csv has nothing for ${year}. Run scripts/fetch-lists.mjs`);
    yearly.unlisted[who].push(+(sum(short, "value") / sum(flows, "value")).toFixed(3));
  }
  const noList = (id: string, side: "buys" | "ships") => !reported.get(id)?.has(year) || gaps.get(id)![side]?.includes(year);
  const silent = flows.filter((f) => !lacks(f) && (noList(f.from, "ships") || noList(f.to, "buys")));
  yearly.unlisted.silent.push(+(sum(silent, "value") / sum(flows, "value")).toFixed(3));
  report.push([year, flows.length, sum(raw, "value").toFixed(0), sum(raw, "tonnes").toFixed(0), sum(flows, "tonnes").toFixed(0),
    replaced.length, (sum(replaced, "value") / sum(flows, "value")).toFixed(4)].join(","));
  for (const [way, side] of [["usedIn", "to"], ["usedOut", "from"]] as const) {
    // Its own list falls short, and so does the other side's, or there is none.
    const [short, other, has] = way === "usedIn" ? ([[3, 4], "from", "ships"] as const) : ([[1, 2], "to", "buys"] as const);
    const none = flows.filter((f) => lacks(f) === NEITHER || ((short as readonly number[]).includes(lacks(f)) && noList(f[other], has)));
    for (const [id, list] of groupBy(none, (f) => f[side])) nobodys[way].set(`${year} ${id}`, list);
    const guessed = groupBy(replaced, (f) => f[side]);
    const all = way === "usedIn" ? yearly.usedInTonnes : yearly.usedOutTonnes;
    for (const [id, list] of guessed) {
      const part = sum(list, "tonnes") / all[id]![n]!;
      if (part >= A_LOT) (yearly.estimated[way][id] ??= {})[year] = +part.toFixed(3);
    }
  }
  writeFileSync(`public/data/flows/${year}.bin`, new Uint8Array(encodeFlows({
    year,
    from: Uint8Array.from(flows, (f) => index.get(f.from)!),
    to: Uint8Array.from(flows, (f) => index.get(f.to)!),
    value: Float32Array.from(flows, (f) => f.value),
    tonnes: Float32Array.from(flows, (f) => f.tonnes),
    estimated: Uint8Array.from(flows, (f) => Number(f.replaced)),
    unlisted: Uint8Array.from(flows, lacks),
  })));
}
for (const table of [yearly.usedInValue, yearly.usedInTonnes, yearly.usedOutValue, yearly.usedOutTonnes]) {
  for (const list of Object.values(table)) list.forEach((x, n) => (list[n] = Math.round(x * 10) / 10));
}
/** Below a thousand tonnes and a million dollars, two offices are often far apart, and nothing hangs on it. */
const ENOUGH = 1000;
/** From this part of a country's trade on, the site says that it is on nobody's list. */
const WORTH_SAYING = 1 / 10;
for (const [way, totals] of Object.entries(readOwn()) as [keyof Yearly["own"], ReturnType<typeof readOwn>["usedIn"]][]) {
  const [values, weights] = way === "usedIn" ? [yearly.usedInValue, yearly.usedInTonnes] : [yearly.usedOutValue, yearly.usedOutTonnes];
  for (const id of Object.keys(values).sort()) {
    for (const [n, year] of years.entries()) {
      const here = { value: values[id]![n]!, tonnes: weights[id]![n]! };
      const reported = totals.get(`${year} ${id}`);
      const own = reported && believable(reported, here);
      const far = (mine: number | undefined, theirs: number) => mine !== undefined && theirs >= ENOUGH && gapOf(mine, theirs);
      if (own && (far(own.value, here.value) || far(own.tonnes, here.tonnes))) {
        const none = nobodys[way].get(`${year} ${id}`) ?? [];
        const parts = [sum(none, "value") / here.value, sum(none, "tonnes") / here.tonnes].map((x) => +x.toFixed(2)) as [number, number];
        (yearly.own[way][id] ??= {})[year] = {
          value: Math.round(own.value),
          ...(own.tonnes !== undefined && { tonnes: Math.round(own.tonnes) }),
          ...(parts.some((x) => x >= WORTH_SAYING) && { neither: parts }),
        };
      }
    }
  }
}

// Rwanda's own reports of what came in and what went on to its neighbors, and its customs' count of clothes cleared
// into the country (trade ministry paper of December 2022, page 51 of the PDF; it stops in 2021).
const cleared = new Map(read("rwanda-customs-count.csv").map((line) => line.split(",").map(Number) as [number, number]));
// The other side of the same trade, and the four rows of finished clothes on the same page of that paper.
const inYears = (file: string, column: number) => new Map(read(file).map((line) => line.split(",")).filter((cells) => cells[column]).map((cells) => [Number(cells[0]), Number(cells[column])]));
const [sellers, congoGot, chinaSent] = [inYears("rwanda-other-side.csv", 1), inYears("rwanda-other-side.csv", 4), inYears("rwanda-other-side.csv", 5)];
const newClothes = new Map(read("rwanda-new-clothes.csv").map((line) => line.split(",").map(Number)).map(([year = 0, ...kinds]) => [year, kinds.reduce((sum, x) => sum + x, 0)]));
/** All kinds of new clothes, by what Rwanda told the UN. */
const allNewClothes = inYears("rwanda-all-new-clothes.csv", 2);
const people = new Map(read("world-bank.csv").map((l) => l.split(",")).filter(([id]) => id === "RWA").map(([, year, n]) => [Number(year), Number(n)]));
const months = read("rwanda-by-month.csv").map((line) => line.split(","));
const rwanda: RwandaRecords = {
  years: [], imports: [], exports: [], toCongo: [], cleared: [], sellers: [], chinaSent: [], congoGot: [], newClothes: [], allNewClothes: [], people: [],
  months: { from: parseInt(months[0]![0]!), imports: months.map((m) => Number(m[1])), exports: months.map((m) => Number(m[2])) },
};
for (const line of read("rwanda-own-records.csv")) {
  const [year = 0, imports = 0, exports = 0, toCongo = 0] = line.split(",").map(Number);
  rwanda.years.push(year);
  rwanda.imports.push(imports);
  rwanda.exports.push(exports);
  rwanda.toCongo.push(toCongo);
  rwanda.cleared.push(cleared.get(year) ?? null);
  rwanda.sellers.push(sellers.get(year) ?? null);
  rwanda.chinaSent.push(chinaSent.get(year) ?? null);
  rwanda.congoGot.push(congoGot.get(year) ?? null);
  rwanda.newClothes.push(newClothes.has(year) ? Math.round(10 * newClothes.get(year)!) / 10 : null);
  rwanda.allNewClothes.push(allNewClothes.get(year) ?? null);
  rwanda.people.push(people.get(year)!);
}

writeFileSync("public/data/rwanda.json", JSON.stringify(rwanda));
writeFileSync("public/data/countries.json", JSON.stringify(countries));
writeFileSync("public/data/duties.json", JSON.stringify(presentDuties(countries.map((c) => c.id))));
writeFileSync("public/data/yearly.json", JSON.stringify(yearly));
writeFileSync("data/cleaning-report.csv", report.join("\n") + "\n");
writeFileSync("public/data/world.json", readFileSync("node_modules/world-atlas/countries-50m.json"));
console.log(`${countries.length} countries, ${years.length} years, ${flows.length} flows`);
