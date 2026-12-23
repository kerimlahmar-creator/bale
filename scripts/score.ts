// Scores the model on real policy changes, by the rules in docs/MODEL.md section 10.
//
//   node scripts/score.ts            writes public/data/scorecard.json and public/data/scorecard.csv
//   node scripts/score.ts --pretend  runs on made-up tariffs in quiet years, to test this script without looking
//   node scripts/score.ts --trial tests.json scores.json
//                                    the same for made-up tests from a file, { known: [], found: [] }, so that the
//                                    Python version (python/bale/score.py) can be compared with this one
import { readFileSync, writeFileSync } from "node:fs";
import type { Yearly } from "../src/data/format.ts";
import { drawParams, generator, MIDDLE, rangeOf } from "../src/model/draws.ts";
import { members } from "../src/model/eu.ts";
import { countries, loadBase, readFlows } from "../src/model/node.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import type { Change, Duty, Params } from "../src/model/types.ts";
import type { Found } from "./find-changes.ts";

/** One policy change found in laws, trade reviews or news. The file is frozen before anything is scored. */
export type KnownEvent = {
  id: string;
  title: string;
  /** Every country whose rules changed. */
  countries: string[];
  /** The countries that get a row on the scorecard. */
  score: string[];
  /** YYYY-MM-DD. */
  effective: string;
  /** The duty in the base years, for each country whose rules changed. */
  before: Record<string, Duty>;
  changes: Change[];
  /** False when the test cannot be read, for the reason in `why`. It is listed, not scored. */
  clean: boolean;
  why: string;
  /** What else could explain the result. Shown beside it, and never used to adjust it. */
  caution: string;
  /** True when its trade figures had been seen before the model's numbers were set. It is left out of the scores. */
  seen?: boolean;
  /** The last full year the policy was in force, when that is less than three years. */
  until?: number;
  /** A file with the country's own records of imports and exports, for a second row on what stayed in the country. */
  ownRecords?: string;
  sources: { title: string; url: string }[];
};

type Test = {
  id: string;
  set: "known" | "record";
  title: string;
  country: string;
  year: number;
  /** The first full year with the policy. */
  first: number;
  until?: number;
  caution: string;
  seen: boolean;
  /** True for a row that counts imports minus exports from the country's own records. */
  kept: boolean;
  /** A ban is shown but not scored: the model says all trade stops, which only tests how well it is enforced. */
  ban: boolean;
};

/** Every change here is ln(new tonnes / base tonnes), so 0 is no change and -0.69 is half. */
export type Row = Test & {
  model: number;
  low: number;
  high: number;
  /** Compared with similar countries over the same years. */
  happened: number;
  /** The same for the first full year alone. */
  firstYear: number;
  /** The country's own change, before similar countries are taken off. */
  raw: number;
  /** Nine in ten similar countries moved less than this. */
  normal: number;
  clear: boolean;
  inRange: boolean;
  controls: string[];
  /** True when the region had fewer than five similar countries, so the whole world was used. */
  wholeWorld: boolean;
  baseTonnes: number;
  baseYears: number[];
  windowYears: number[];
  /** How well the model guessed which suppliers would gain and lose share, -1 to 1. */
  shares: number | null;
};

export type Fit = {
  tests: number;
  inRange: number;
  /** Tests where the model was closer than guessing that nothing would happen. */
  closer: number;
  /** Average misses, in logs. */
  modelMiss: number;
  nothingMiss: number;
  skill: number;
  slope: number;
  /** The middle 90% of slopes that luck alone gives, and the share of them at least as large as the real one. */
  luck: { low: number; high: number; share: number };
};

export type Scorecard = {
  rules: string;
  rows: Row[];
  notScored: { id: string; title: string; countries: string[]; effective: string; why: string }[];
  fits: Record<"all" | "known" | "record", Fit | null>;
};

/** The commit that fixed the tests and the model's numbers, before any score was seen. */
const FROZEN = "9a320f9";
const LAST_YEAR = 2023; // 2024 is not final
const TONNES = 500;
const DRAWS = 400;
const LUCK = 2000;
/** Less than this share of the base counts as this share, because zero has no logarithm. */
const FLOOR = 0.01;

const pretend = process.argv.includes("--pretend");
const trialAt = process.argv.indexOf("--trial");
const [trialTests, trialScores] = trialAt < 0 ? [] : process.argv.slice(trialAt + 1);
const real = !pretend && !trialTests;
const trial: { known: KnownEvent[]; found: Found[] } = trialTests
  ? JSON.parse(readFileSync(trialTests, "utf8"))
  : { known: [], found: [] };
const yearly: Yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8"));
const ids = countries.map((c) => c.id);
const region = new Map(countries.map((c) => [c.id, c.region]));
const nameOf = new Map(countries.map((c) => [c.id, c.name]));

const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, k) => from + k);
const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length;
const percentile = (list: number[], share: number) => {
  const sorted = [...list].sort((a, b) => a - b);
  const place = share * (sorted.length - 1);
  const below = sorted[Math.floor(place)]!;
  return below + (place % 1) * (sorted[Math.ceil(place)]! - below);
};
const tonnesIn = (country: string, year: number) => yearly.usedInTonnes[country]?.[yearly.years.indexOf(year)] ?? 0;
const average = (country: string, years: number[]) => mean(years.map((y) => tonnesIn(country, y)));
const logRatio = (now: number, base: number) => Math.log(Math.max(now / base, FLOOR));

// Section 10.3: a country whose own rules changed cannot stand in for "nothing happened".
const busy = new Map<string, number[]>();
const mark = (country: string, year: number) => busy.set(country, [...(busy.get(country) ?? []), year]);
let last: { country: string; rate: number } | undefined;
for (const line of readFileSync("data/duties.csv", "utf8").trim().split("\n").slice(1)) {
  const [country = "", year, rate, , , , perKilo] = line.split(",");
  if (Number(perKilo) > 0) continue;
  if (last?.country === country && Math.abs(Number(rate) - last.rate) >= 10 - 1e-6) mark(country, Number(year));
  last = { country, rate: Number(rate) };
}
const known: KnownEvent[] = real ? JSON.parse(readFileSync("src/model/events/known.json", "utf8")).events : trial.known;
for (const e of known) for (const c of e.countries) mark(c, Number(e.effective.slice(0, 4)));

const quiet = (country: string, year: number) =>
  !(busy.get(country) ?? []).some((y) => y >= year - 3 && y <= year + 2) &&
  members(year - 3).has(country) === members(year + 2).has(country);

/** What happened to a country's imports, compared with similar countries over the same years. */
function measure(country: string, year: number, first: number, until = LAST_YEAR, own?: Map<number, number>) {
  const baseYears = span(year - 3, year - 1);
  const windowYears = span(first, Math.min(first + 2, until, LAST_YEAR));
  const amount = (c: string, years: number[]) =>
    own && c === country ? mean(years.map((y) => own.get(y)!)) : average(c, years);
  const change = (c: string, years: number[]) => logRatio(amount(c, years), amount(c, baseYears));
  const fits = ids.filter(
    (c) =>
      c !== country &&
      average(c, baseYears) >= TONNES &&
      windowYears.every((y) => tonnesIn(c, y) > 0) &&
      quiet(c, year),
  );
  const near = fits.filter((c) => region.get(c) === region.get(country));
  const wholeWorld = near.length < 5;
  const controls = wholeWorld ? fits : near;
  const effect = (c: string, years: number[]) =>
    change(c, years) - percentile(controls.filter((k) => k !== c).map((k) => change(k, years)), 0.5);
  const placebos = controls.map((c) => effect(c, windowYears));
  const happened = effect(country, windowYears);
  const normal = percentile(placebos.map(Math.abs), 0.9);
  return {
    placebos,
    row: {
      happened,
      firstYear: effect(country, [first]),
      raw: change(country, windowYears),
      normal,
      clear: Math.abs(happened) > normal,
      controls,
      wholeWorld,
      baseTonnes: amount(country, baseYears),
      baseYears,
      windowYears,
    },
  };
}

/** What the model says, knowing only the base years and the policy. */
function predict(country: string, year: number, before: Record<string, Duty>, changes: Change[]) {
  const base = loadBase(span(year - 3, year - 1), before);
  const policy = policyFor(base, { changes });
  const j = base.ids.indexOf(country);
  const routes = [...base.to.keys()].filter((r) => base.to[r] === j);
  const run = (params: Params) => {
    const { quantity } = solve(base, policy, params);
    return routes.map((r) => base.tonnes[r]! * quantity[r]!);
  };
  const sum = (list: number[]) => list.reduce((s, x) => s + x, 0);
  const total = sum(routes.map((r) => base.tonnes[r]!));
  const after = run(MIDDLE);
  const random = generator(1);
  const draws = Array.from({ length: DRAWS }, () => logRatio(sum(run(drawParams(random))), total));
  const suppliers = routes.map((r, k) => ({
    id: base.ids[base.from[r]!]!,
    was: base.tonnes[r]! / total,
    will: after[k]! / sum(after),
  }));
  return { model: logRatio(sum(after), total), ...rangeOf(draws), suppliers };
}

/** Section 10.4, point 6. Null when the model expects no supplier to gain or lose, as with one rate for all. */
function shareFit(country: string, windowYears: number[], suppliers: { id: string; was: number; will: number }[]) {
  const got = new Map<string, number>();
  for (const year of windowYears) {
    const f = readFlows(year);
    f.to.forEach((to, k) => {
      if (ids[to] === country) got.set(ids[f.from[k]!]!, (got.get(ids[f.from[k]!]!) ?? 0) + f.tonnes[k]!);
    });
  }
  const all = [...got.values()].reduce((s, x) => s + x, 0);
  const points = suppliers.map((s) => ({ w: s.was, x: s.will - s.was, y: (got.get(s.id) ?? 0) / all - s.was }));
  const avg = (pick: (p: (typeof points)[0]) => number) => points.reduce((s, p) => s + p.w * pick(p), 0);
  const [mx, my] = [avg((p) => p.x), avg((p) => p.y)];
  const sx = Math.sqrt(avg((p) => (p.x - mx) ** 2));
  const sy = Math.sqrt(avg((p) => (p.y - my) ** 2));
  return sx < 1e-3 || sy === 0 ? null : avg((p) => (p.x - mx) * (p.y - my)) / (sx * sy);
}

/**
 * The line through zero with the smallest misses. That is the median of y / x with each point weighted by the size
 * of x, so one odd country cannot swing it the way it would swing a least squares line.
 */
function slopeOf(points: { x: number; y: number }[]) {
  const ratios = points.map(({ x, y }) => ({ ratio: y / x, weight: Math.abs(x) })).sort((p, q) => p.ratio - q.ratio);
  const half = ratios.reduce((sum, p) => sum + p.weight, 0) / 2;
  let running = 0;
  for (const p of ratios) if ((running += p.weight) >= half) return p.ratio;
  return NaN;
}

function fit(tests: { row: Row; placebos: number[] }[]): Fit | null {
  const scored = tests.filter((t) => !t.row.ban && !t.row.seen);
  if (scored.length < 3) return null;
  const model = mean(scored.map((t) => Math.abs(t.row.happened - t.row.model)));
  const nothing = mean(scored.map((t) => Math.abs(t.row.happened)));
  const slope = slopeOf(scored.map((t) => ({ x: t.row.model, y: t.row.happened })));
  const random = generator(2);
  const slopes = Array.from({ length: LUCK }, () =>
    slopeOf(scored.map((t) => ({ x: t.row.model, y: t.placebos[Math.floor(random() * t.placebos.length)]! }))),
  );
  return {
    tests: scored.length,
    inRange: scored.filter((t) => t.row.inRange).length,
    closer: scored.filter((t) => Math.abs(t.row.happened - t.row.model) < Math.abs(t.row.happened)).length,
    modelMiss: model,
    nothingMiss: nothing,
    skill: 1 - model / nothing,
    slope,
    luck: { ...rangeOf(slopes), share: slopes.filter((s) => s >= slope).length / LUCK },
  };
}

function runTest(test: Test, before: Record<string, Duty>, changes: Change[], own?: Map<number, number>) {
  const { row, placebos } = measure(test.country, test.year, test.first, test.until, own);
  const { model, low, high, suppliers } = predict(test.country, test.year, before, changes);
  const shares = test.set === "known" && !test.kept ? shareFit(test.country, row.windowYears, suppliers) : null;
  const inRange = row.happened >= low && row.happened <= high;
  return { row: { ...test, model, low, high, inRange, shares, ...row } satisfies Row, placebos };
}

/** Imports minus exports, by year. */
const kept = (file: string) =>
  new Map(
    readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => {
      const [year, imports, exports] = l.split(",").map(Number) as [number, number, number];
      return [year, imports - exports] as const;
    }),
  );
const percent = (share: number): Duty => ({ percent: share, perKg: 0, rule: "sum" });
const tests: ReturnType<typeof runTest>[] = [];
const notScored: Scorecard["notScored"] = [];

for (const e of known) {
  if (!e.clean) {
    notScored.push({ id: e.id, title: e.title, countries: e.countries, effective: e.effective, why: e.why });
    continue;
  }
  const year = Number(e.effective.slice(0, 4));
  const first = e.effective.slice(5, 7) === "01" ? year : year + 1;
  const ban = e.changes.some((c) => c.kind === "ban");
  for (const country of e.score) {
    const { title, until, caution } = e;
    const id = e.score.length > 1 ? `${e.id}-${country}` : e.id;
    const test = { id, set: "known", title, country, year, first, until, caution, seen: !!e.seen, kept: false, ban } as const;
    tests.push(runTest(test, e.before, e.changes));
    if (e.ownRecords) tests.push(runTest({ ...test, id: `${id}-kept`, kept: true }, e.before, e.changes, kept(e.ownRecords)));
  }
}

/** What else happened, for the changes found by rule. */
const notes = new Map(
  readFileSync("data/changes-notes.csv", "utf8").trim().split("\n").slice(1).map((l) => {
    const [country, year, ...note] = l.split(",");
    return [`${country}-${year}`, note.join(",")] as const;
  }),
);
const recorded: Found[] = real
  ? JSON.parse(readFileSync("src/model/events/found.json", "utf8"))
  : pretend
    ? madeUp()
    : trial.found;
for (const e of recorded) {
  const rate = (x: number) => `${+(x * 100).toFixed(1)}%`;
  const title = `Tariff ${e.after > e.before ? "raised" : "cut"}, ${rate(e.before)} to ${rate(e.after)}`;
  const test = { id: e.id, set: "record", title, country: e.country, year: e.year, first: e.year, caution: notes.get(e.id) ?? "", seen: false, kept: false, ban: false } as const;
  const change: Change = { kind: "duty", importers: [e.country], exporters: "all", duty: percent(e.after) };
  tests.push(runTest(test, { [e.country]: percent(e.before) }, [change]));
}

/** Tariffs that never happened, in countries and years where nothing did. The model should do worse than "nothing". */
function madeUp(): Found[] {
  const random = generator(7);
  const list: Found[] = [];
  while (list.length < 20) {
    const country = ids[Math.floor(random() * ids.length)]!;
    const year = 1998 + Math.floor(random() * 24);
    const tonnes = average(country, span(year - 3, year - 1));
    if (tonnes < TONNES || !quiet(country, year) || !tonnesIn(country, year)) continue;
    const [before, after] = random() < 0.5 ? [0.1, 0.35] : [0.35, 0.1];
    list.push({ id: `${country}-${year}`, country, year, before, after, tonnes, special: 0 });
  }
  return list;
}

const card: Scorecard = {
  rules: FROZEN,
  rows: tests.map((t) => t.row),
  notScored,
  fits: {
    all: fit(tests),
    known: fit(tests.filter((t) => t.row.set === "known")),
    record: fit(tests.filter((t) => t.row.set === "record")),
  },
};

const factor = (x: number) => Math.exp(x).toFixed(2);
for (const r of card.rows) {
  console.log(
    `${(nameOf.get(r.country) ?? r.country).padEnd(24)} ${r.year}  ${r.title.padEnd(44).slice(0, 44)}` +
      `  model x${factor(r.model)} (${factor(r.low)} to ${factor(r.high)})  happened x${factor(r.happened)}` +
      `${r.clear ? " clear" : ""}${r.inRange ? " in range" : ""}`,
  );
}
console.log(card.fits);

if (trialScores) writeFileSync(trialScores, JSON.stringify(card, null, 1));
if (real) {
  const tidy = (_: string, x: unknown) => (typeof x === "number" ? +x.toPrecision(6) : x);
  writeFileSync("public/data/scorecard.json", JSON.stringify(card, tidy));
  const quote = (s: string) => (/[",]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const columns = [
    "id", "set", "country", "title", "year", "first", "model", "low", "high", "happened", "firstYear", "raw", "normal",
    "clear", "inRange", "ban", "seen", "kept", "wholeWorld", "baseTonnes", "shares", "caution",
  ] as const;
  const rows = card.rows.map((r) =>
    columns.map((c) => (typeof r[c] === "number" ? +r[c].toPrecision(6) : quote(String(r[c] ?? "")))).join(","),
  );
  writeFileSync("public/data/scorecard.csv", [...columns, "controls"].join(",") + "\n" + rows.map((l, k) => `${l},${card.rows[k]!.controls.join(" ")}`).join("\n") + "\n");
}
