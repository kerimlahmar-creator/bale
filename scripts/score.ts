// Scores the model on real policy changes, by the rules in docs/MODEL.md section 10.
//
//   node scripts/score.ts            writes public/data/scorecard.json and public/data/scorecard.csv
//   node scripts/score.ts --pretend  runs on made-up tariffs in quiet years, to test this script without looking
//   node scripts/score.ts --trial tests.json scores.json
//                                    the same for made-up tests from a file, { known: [], found: [] }, so that the
//                                    Python version (python/bale/score.py) can be compared with this one
import { readFileSync, writeFileSync } from "node:fs";
import iso from "i18n-iso-countries";
import type { Yearly } from "../src/data/format.ts";
import type { Fit, Row, Scorecard, Source } from "../src/data/scorecard.ts";
import { drawParams, generator, MIDDLE, rangeOf } from "../src/model/draws.ts";
import { members } from "../src/model/eu.ts";
import { countries, loadBase } from "../src/model/node.ts";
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
  /** False when no country of the event can be scored. */
  clean: boolean;
  /** Why it, or some of its countries, cannot be scored. */
  why: string;
  /** What else could explain the result. Shown beside it, and never used to adjust it. */
  caution: string;
  /** True when its trade figures had been seen before the model's numbers were set. It is left out of the scores. */
  seen?: boolean;
  /** The last full year the policy was in force, when that is less than three years. */
  until?: number;
  /** A file with the country's own records of imports and exports, for a second row on what stayed in the country. */
  ownRecords?: string;
  sources: Source[];
};

type Test = Pick<
  Row,
  "id" | "set" | "title" | "country" | "year" | "first" | "until" | "caution" | "sources" | "seen" | "kept" | "ban"
>;

/** The commit that fixed the tests and the model's numbers, before any score was seen. */
const FROZEN = "9a320f9";
const LAST_YEAR = 2023; // 2024 is not final
const TONNES = 500;
const DRAWS = 400;
const REPEATS = 2000;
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

/** No change of its own from three years before `year` to two years after it, or to the end of the window if later. */
const quiet = (country: string, year: number, end = year) => {
  const [first, last] = [year - 3, Math.max(year + 2, end)];
  return (
    !(busy.get(country) ?? []).some((y) => y >= first && y <= last) &&
    members(first).has(country) === members(last).has(country)
  );
};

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
      quiet(c, year, windowYears.at(-1)),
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
    return routes.reduce((sum, r) => sum + base.tonnes[r]! * quantity[r]!, 0);
  };
  const total = routes.reduce((sum, r) => sum + base.tonnes[r]!, 0);
  const random = generator(1);
  const draws = Array.from({ length: DRAWS }, () => logRatio(run(drawParams(random)), total));
  return { model: logRatio(run(MIDDLE), total), ...rangeOf(draws) };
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

/** Points 1 to 4 of section 10.4: how close the model came to what happened. */
function judge(tests: Pick<Row, "model" | "low" | "high" | "happened">[]) {
  const modelMiss = mean(tests.map((t) => Math.abs(t.happened - t.model)));
  const nothingMiss = mean(tests.map((t) => Math.abs(t.happened)));
  return {
    inRange: tests.filter((t) => t.happened >= t.low && t.happened <= t.high).length,
    closer: tests.filter((t) => Math.abs(t.happened - t.model) < Math.abs(t.happened)).length,
    modelMiss,
    nothingMiss,
    skill: 1 - modelMiss / nothingMiss,
    slope: slopeOf(tests.map((t) => ({ x: t.model, y: t.happened }))),
  };
}

function fit(all: { row: Row; placebos: number[] }[]): Fit | null {
  const tests = all.filter((t) => !t.row.ban && !t.row.seen);
  if (tests.length < 3) return null;
  const real = judge(tests.map((t) => t.row));
  const random = generator(2);
  // Points 5 and 6: what luck alone would score, and what a model that is exactly right would.
  const repeats = Array.from({ length: REPEATS }, () => {
    const wandered = tests.map((t) => t.placebos[Math.floor(random() * t.placebos.length)]!);
    return {
      luck: judge(tests.map((t, k) => ({ ...t.row, happened: wandered[k]! }))),
      perfect: judge(tests.map((t, k) => ({ ...t.row, happened: t.row.model + wandered[k]! }))),
    };
  });
  const perfect = (name: "skill" | "slope" | "inRange") => rangeOf(repeats.map((r) => r.perfect[name]));
  const slopes = repeats.map((r) => r.luck.slope);
  return {
    tests: tests.length,
    ...real,
    luck: { ...rangeOf(slopes), share: slopes.filter((slope) => slope >= real.slope).length / REPEATS },
    perfect: { skill: perfect("skill"), slope: perfect("slope"), inRange: perfect("inRange") },
  };
}

function runTest(test: Test, before: Record<string, Duty>, changes: Change[], own?: Map<number, number>) {
  const { row, placebos } = measure(test.country, test.year, test.first, test.until, own);
  const { model, low, high } = predict(test.country, test.year, before, changes);
  const inRange = row.happened >= low && row.happened <= high;
  return { row: { ...test, model, low, high, inRange, ...row } satisfies Row, placebos };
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
  // An event that is scored for some of its countries says in `why` what kept the others out.
  const { id, title, countries, effective, why, sources = [] } = e;
  if (why) notScored.push({ id, title, countries, effective, why, sources });
  if (!e.clean) continue;
  const year = Number(e.effective.slice(0, 4));
  const first = e.effective.slice(5, 7) === "01" ? year : year + 1;
  const ban = e.changes.some((c) => c.kind === "ban");
  for (const country of e.score) {
    const { until, caution } = e;
    const row = e.score.length > 1 ? `${id}-${country}` : id;
    const test = { id: row, set: "known", title, country, year, first, until, caution, sources, seen: !!e.seen, kept: false, ban } as const;
    tests.push(runTest(test, e.before, e.changes));
    if (e.ownRecords) tests.push(runTest({ ...test, id: `${row}-kept`, kept: true }, e.before, e.changes, kept(e.ownRecords)));
  }
}

/** What else happened, for the changes found by rule. */
const notes = new Map(
  readFileSync("data/changes-notes.csv", "utf8").trim().split("\n").slice(1).map((l) => {
    const [country, year, ...note] = l.split(",");
    return [`${country}-${year}`, note.join(",")] as const;
  }),
);
/** Every general rate the database has for a country, as a file. */
const ratesOf = (country: string) =>
  `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${iso.alpha3ToNumeric(country)}/partner/000/product/630900/year/all/datatype/reported`;
const recorded: Found[] = real
  ? JSON.parse(readFileSync("src/model/events/found.json", "utf8"))
  : pretend
    ? madeUp()
    : trial.found;
for (const e of recorded) {
  const rate = (x: number) => `${+(x * 100).toFixed(1)}%`;
  const title = `Tariff ${e.after > e.before ? "raised" : "cut"}, ${rate(e.before)} to ${rate(e.after)}`;
  const sources = [{ title: "World Bank WITS / UNCTAD TRAINS", url: ratesOf(e.country) }];
  const test = { id: e.id, set: "record", title, country: e.country, year: e.year, first: e.year, caution: notes.get(e.id) ?? "", sources, seen: false, kept: false, ban: false } as const;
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
console.dir(card.fits, { depth: 4 });

if (trialScores) writeFileSync(trialScores, JSON.stringify(card, null, 1));
if (real) {
  const tidy = (_: string, x: unknown) => (typeof x === "number" ? +x.toPrecision(6) : x);
  writeFileSync("public/data/scorecard.json", JSON.stringify(card, tidy));
  const quote = (s: string) => (/[",]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const columns = [
    "id", "set", "country", "title", "year", "first", "model", "low", "high", "happened", "firstYear", "raw", "normal",
    "clear", "inRange", "ban", "seen", "kept", "wholeWorld", "baseTonnes", "caution",
  ] as const;
  const rows = card.rows.map((r) =>
    columns.map((c) => (typeof r[c] === "number" ? +r[c].toPrecision(6) : quote(String(r[c] ?? "")))).join(","),
  );
  writeFileSync("public/data/scorecard.csv", [...columns, "controls"].join(",") + "\n" + rows.map((l, k) => `${l},${card.rows[k]!.controls.join(" ")}`).join("\n") + "\n");
}
