// Scores the model on real policy changes, by the rules in docs/MODEL.md section 10.
//
//   node scripts/score.ts            writes public/data/scorecard.json and public/data/scorecard.csv
//   node scripts/score.ts --pretend  runs on made-up tariffs in quiet years, to test this script without looking
//   node scripts/score.ts --trial tests.json scores.json
//                                    the same for made-up tests from a file, { known: [], found: [] }, so that the
//                                    Python version (python/bale/score.py) can be compared with this one
import { readFileSync, writeFileSync } from "node:fs";
import iso from "i18n-iso-countries";
import type { RwandaRecords, Yearly } from "../src/data/format.ts";
import { believable, gapOf } from "../src/data/own.ts";
import { clearedIn, collectedIn } from "../src/data/rwanda.ts";
import { isScored, verdict, type Counted, type Earlier, type Fit, type Row, type Scorecard, type Source } from "../src/data/scorecard.ts";
import { drawParams, generator, MIDDLE, rangeOf } from "../src/model/draws.ts";
import { countries, loadBase } from "../src/model/node.ts";
import { byCountry } from "../src/model/outcome.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import type { Change, Duty, Params } from "../src/model/types.ts";
import { average, comparing, logRatio, mean, span, TONNES, tonnesIn, type Unit } from "./compare.ts";
import { readOwn } from "./flows.ts";
import type { Found } from "./find-changes.ts";
import { FROZEN } from "./frozen.ts";
import { groupBy } from "../src/model/group.ts";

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

const read = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8"));

type Test = Pick<
  Row,
  "id" | "set" | "title" | "country" | "year" | "first" | "until" | "caution" | "sources" | "seen" | "kept" | "ban" | "takenOut" | "corrected"
>;

const DRAWS = 400;
const REPEATS = 2000;

const pretend = process.argv.includes("--pretend");
const trialAt = process.argv.indexOf("--trial");
const [trialTests, trialScores] = trialAt < 0 ? [] : process.argv.slice(trialAt + 1);
const real = !pretend && !trialTests;
const trial: { known: KnownEvent[]; found: Found[] } = trialTests
  ? read(trialTests)
  : { known: [], found: [] };
const ids = countries.map((c) => c.id);
const nameOf = new Map(countries.map((c) => [c.id, c.name]));

const known: KnownEvent[] = real ? read<{ events: KnownEvent[] }>("src/model/events/known.json").events : trial.known;
const { quiet, measure } = comparing(known);

/** What the model says about what a country buys, or the tariff it collects, knowing only the base years and the policy. */
function predict(of: Unit | "revenue", country: string, year: number, before: Record<string, Duty>, changes: Change[]) {
  const base = loadBase(span(year - 3, year - 1), before);
  const policy = policyFor(base, { changes });
  const run = (params: Params) => {
    const { importers } = byCountry(base, policy, solve(base, policy, params), params);
    const { before, after } = importers.find((c) => c.id === country)![of];
    return logRatio(after, before);
  };
  const random = generator(1);
  const draws = Array.from({ length: DRAWS }, () => run(drawParams(random)));
  return { model: run(MIDDLE), ...rangeOf(draws) };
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

type Scored = { row: Row; placebos: number[] };
function fit(tests: Scored[]): Fit | null {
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

/**
 * The same as points 5 and 6, but countries under one policy share their luck: the same year, against the same countries.
 * Added after the scores: docs/MODEL.md, section 11.
 */
function onePerPolicy(tests: Scored[]): Scorecard["onePerPolicy"] {
  if (tests.length < 3) return undefined;
  const real = judge(tests.map((t) => t.row));
  const policy = ({ row }: Scored) => `${row.year} ${row.controls.join()}`;
  const policies = [...new Set(tests.map(policy))];
  const random = generator(3);
  const repeats = Array.from({ length: 10 * REPEATS }, () => {
    const luck = new Map(policies.map((p) => [p, random()]));
    const wandered = tests.map((t) => t.placebos[Math.floor(luck.get(policy(t))! * t.placebos.length)]!);
    return {
      slope: judge(tests.map((t, k) => ({ ...t.row, happened: wandered[k]! }))).slope,
      skill: judge(tests.map((t, k) => ({ ...t.row, happened: t.row.model + wandered[k]! }))).skill,
    };
  });
  return {
    policies: policies.length,
    skill: rangeOf(repeats.map((r) => r.skill)),
    share: repeats.filter((r) => r.slope >= real.slope).length / repeats.length,
  };
}

/** What each country's own customs counted. The tests for trying the program out have made-up countries and years. */
const ownTotals = real ? readOwn().usedIn : new Map<string, never>();
/** The same test with those tonnes, in the years in which they are far from the ones here. */
function byItsOwnCustoms({ country, year, first, until }: Test, { baseYears, windowYears, low, high }: Pick<Row, "baseYears" | "windowYears" | "low" | "high">): Row["own"] {
  const all = [...baseYears, ...windowYears];
  const years = all.flatMap((y) => {
    const reported = ownTotals.get(`${y} ${country}`);
    const here = tonnesIn(country, y);
    const own = reported && believable(reported, { value: average(country, [y], "value"), tonnes: here })?.tonnes;
    return own !== undefined && gapOf(own, here) ? [{ year: y, here, own }] : [];
  });
  if (!years.length) return undefined;
  const swapped = new Map(all.map((y) => [y, years.find((x) => x.year === y)?.own ?? tonnesIn(country, y)]));
  const { happened } = measure(country, year, first, until, { own: swapped }).row;
  return { years, happened, inRange: happened >= low && happened <= high };
}

type Ran = Scored & { inDollars: () => Scored };
function runTest(test: Test, before: Record<string, Duty>, changes: Change[], own?: Map<number, number>): Ran {
  const run = (unit: Unit): Scored => {
    const { row, placebos } = measure(test.country, test.year, test.first, test.until, { own, unit });
    const { model, low, high } = predict(unit, test.country, test.year, before, changes);
    const inRange = row.happened >= low && row.happened <= high;
    const others = unit === "tonnes" && isScored(test) ? byItsOwnCustoms(test, { ...row, low, high }) : undefined;
    return { row: { ...test, model, low, high, inRange, ...row, ...(others && { own: others }) }, placebos };
  };
  return { ...run("tonnes"), inDollars: () => run("value") };
}

/** Imports minus exports, by year. */
const kept = (file: string) =>
  new Map(
    readFileSync(file, "utf8").trim().split("\n").slice(1).map((l) => {
      const [year, imports, exports] = l.split(",").map(Number) as [number, number, number];
      return [year, imports - exports] as const;
    }),
  );
/** What the tariff brings in: the model, next to what its customs counted. Only Rwanda has such a count. */
function collected(country: string, year: number, before: Record<string, Duty>, changes: Change[]): Row["collected"] {
  const [records, yearly]: [RwandaRecords, Yearly] = [read("public/data/rwanda.json"), read("public/data/yearly.json")];
  const years = records.years.filter((y) => y > year + 3 && clearedIn(records, y) > 0);
  const [then, now, later] = [[year - 1], span(year + 1, year + 3), years].map((list) => mean(list.map((y) => collectedIn(records, yearly, y)))) as [number, number, number];
  return { ...predict("revenue", country, year, before, changes), happened: logRatio(now, then), later: { years, happened: logRatio(later, then) } };
}
/** The model's side sum for new clothes, next to the ones that its customs counted coming in, over the same years. */
function replaced(country: string, year: number, before: Record<string, Duty>, changes: Change[]): Row["newClothes"] {
  const { years, newClothes, allNewClothes }: RwandaRecords = read("public/data/rwanda.json");
  const more = (counted: (number | null)[]) => {
    const came = (list: number[]) => mean(list.map((y) => counted[years.indexOf(y)]!));
    return came(span(year + 1, year + 3)) - came([year - 1]);
  };
  const base = loadBase(span(year - 3, year - 1), before);
  const policy = policyFor(base, { changes });
  const { importers } = byCountry(base, policy, solve(base, policy, MIDDLE), MIDDLE);
  return { model: importers.find((c) => c.id === country)!.newClothes, happened: more(newClothes), all: more(allNewClothes) };
}
const percent = (share: number): Duty => ({ percent: share, perKg: 0, rule: "sum" });
/**
 * What a search for every import tax found after the first scores: docs/research/import-taxes.md. The two frozen lists stay
 * as they are, and these files say what is different.
 */
const foundLater = <T extends { id: string }>(file: string): T[] => (real ? read(`src/model/events/${file}`) : []);
/** Changes that break a rule of docs/MODEL.md section 10.1 once every import tax is counted. */
const takenOut = new Map(foundLater<{ id: string } & NonNullable<Row["takenOut"]>>("taken-out.json").map(({ id, why, sources }) => [id, { why, sources }]));
const outOf = (id: string) => (takenOut.has(id) ? { takenOut: takenOut.get(id)! } : {});
/** Changes the program picked that are still tests, with the rates they really had. */
const corrected = new Map(foundLater<{ id: string; before: number; after: number; why: string; sources: Source[] }>("corrected.json").map((c) => [c.id, c]));
/** The same tests with their first rates, for the scores from before. */
const asFirst = new Map<string, Scored>();
/** Reasons that the first list has wrong, for events that were never tests. */
const reworded = new Map(foundLater<{ id: string; why: string }>("reworded.json").map(({ id, why }) => [id, why]));
/** Decisions that were near a rule, on either side of it. `before` is the old rate it really had, where the first test had another. */
const closeCalls = foundLater<{ id: string; why: string; before?: number }>("close-calls.json");
/** Those with another old rate, as they would be tested had the decision gone the other way. */
const otherWay = new Map<string, Scored>();
const tests: Ran[] = [];
const notScored: Scorecard["notScored"] = [];

for (const e of known) {
  // An event that is scored for some of its countries says in `why` what kept the others out.
  const { id, title, countries, effective, sources = [] } = e;
  const why = reworded.get(id) ?? e.why;
  if (why) notScored.push({ id, title, countries, effective, why, sources });
  if (!e.clean) continue;
  const year = Number(e.effective.slice(0, 4));
  const first = e.effective.slice(5, 7) === "01" ? year : year + 1;
  for (const country of e.score) {
    const { until, caution } = e;
    const ban = e.changes.some((c) => c.kind === "ban" && c.importers.includes(country));
    const row = e.score.length > 1 ? `${id}-${country}` : id;
    const test = { id: row, set: "known", title, country, year, first, until, caution, sources, seen: !!e.seen, kept: false, ban, ...outOf(row) } as const;
    const ran = runTest(test, e.before, e.changes);
    tests.push(real && e.ownRecords ? { ...ran, row: { ...ran.row, collected: collected(country, year, e.before, e.changes), newClothes: replaced(country, year, e.before, e.changes) } } : ran);
    const percent = closeCalls.find((c) => c.id === row)?.before;
    if (percent !== undefined) otherWay.set(row, runTest(test, { ...e.before, [country]: { ...e.before[country]!, percent } }, e.changes));
    if (e.ownRecords) tests.push(runTest({ ...test, id: `${row}-kept`, kept: true }, e.before, e.changes, kept(e.ownRecords)));
  }
}

/** What else happened, for the changes found by rule. */
const notes = new Map(
  readFileSync("data/changes-notes.csv", "utf8").trim().split("\n").slice(1).map((l) => {
    const [country, year, ...note] = l.split(",");
    return [`${country}-${year}`, note.join(",")] as [string, string];
  }),
);
/** Every general rate the database has for a country, as a file. */
const ratesOf = (country: string) =>
  `https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/${iso.alpha3ToNumeric(country)}/partner/000/product/630900/year/all/datatype/reported`;
/** What the first run saw, before any weight was corrected. */
const firstSeen = new Map(real ? read<{ rows: Row[] }>("data/first-scores.json").rows.map((r) => [r.id, r.happened]) : []);
const recorded: Found[] = real
  ? read("src/model/events/found.json")
  : pretend
    ? madeUp()
    : trial.found;
for (const e of recorded) {
  const rate = (x: number) => `${+(x * 100).toFixed(1)}%`;
  const run = (tax: string, { before, after }: Pick<Found, "before" | "after">, more: Partial<Test> = {}) => {
    const test: Test = {
      id: e.id, set: "record", title: `${tax} ${after > before ? "raised" : "cut"}, ${rate(before)} to ${rate(after)}`, country: e.country, year: e.year, first: e.year,
      caution: notes.get(e.id) ?? "", sources: [{ title: "World Bank WITS / UNCTAD TRAINS", url: ratesOf(e.country) }], seen: false, kept: false, ban: false,
      ...outOf(e.id), ...more,
    };
    const change: Change = { kind: "duty", importers: [e.country], exporters: "all", duty: percent(after) };
    return runTest(test, { [e.country]: percent(before) }, [change]);
  };
  const first = run("Tariff", e);
  const right = corrected.get(e.id);
  if (right) asFirst.set(e.id, first);
  const { title, model, low, high, inRange } = first.row;
  // Its caution was about the first rates, and the reason for the new ones takes its place.
  tests.push(right ? run("Import taxes", right, { caution: "", sources: right.sources, corrected: { why: right.why, was: { title, model, low, high, inRange, happened: firstSeen.get(e.id) } } }) : first);
}
const strangers = [
  ...[...takenOut.keys(), ...closeCalls.map((c) => c.id)].filter((id) => !tests.some((t) => t.row.id === id)),
  ...[...corrected.keys()].filter((id) => !asFirst.has(id)),
  ...closeCalls.filter((c) => c.before !== undefined && !otherWay.has(c.id)).map((c) => c.id),
];
if (strangers.length) throw new Error(`These were found later, but are not tests: ${strangers.join(", ")}`);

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

const fitsOf = (list: Scored[]): Scorecard["fits"] => ({
  all: fit(list),
  known: fit(list.filter((t) => t.row.set === "known")),
  record: fit(list.filter((t) => t.row.set === "record")),
});
const verdictsOf = (rows: Row[]): Earlier["verdicts"] =>
  Object.fromEntries([...groupBy(rows, verdict)].map(([word, list]) => [word, list.length]));

/** Section 10.5, rule 2: the scores of December 22, 2026, and those with the weights corrected but no test taken out yet. */
function earlier(): Earlier[] {
  const first: Pick<Scorecard, "rows" | "fits"> = read("data/first-scores.json");
  const all = tests.map((t) => asFirst.get(t.row.id) ?? t).filter((t) => !t.row.ban && !t.row.seen);
  return [
    { what: "first", fits: first.fits, verdicts: verdictsOf(first.rows.filter(isScored)) },
    { what: "weights", fits: fitsOf(all), verdicts: verdictsOf(all.map((t) => t.row)) },
  ];
}

const near = new Set(closeCalls.map((c) => c.id));
function counted(list: Scored[]) {
  const all = fit(list);
  return all && { fit: all, judged: list.filter((t) => verdict(t.row) !== "Can't tell").length };
}
function countedInDollars(): Scorecard["dollars"] {
  const list = tests.filter((t) => isScored(t.row)).map((t) => t.inDollars());
  const all = counted(list);
  const rows = list.map(({ row: { id, model, low, high, happened, normal, clear, inRange } }): Counted => ({ id, model, low, high, happened, normal, clear, inRange }));
  return all ? { ...all, rows } : undefined;
}
const card: Scorecard = {
  rules: FROZEN,
  rows: tests.map((t) => t.row),
  notScored,
  fits: fitsOf(tests.filter((t) => isScored(t.row))),
  ...(real && { earlier: earlier(), dollars: countedInDollars(), onePerPolicy: onePerPolicy(tests.filter((t) => isScored(t.row))) }),
  ...(near.size && {
    closeCalls: {
      calls: closeCalls.map(({ id, why }) => ({ id, why })),
      back: counted(tests.filter((t) => isScored(t.row) || near.has(t.row.id)).map((t) => otherWay.get(t.row.id) ?? t)),
      without: counted(tests.filter((t) => isScored(t.row) && !near.has(t.row.id))),
    },
  }),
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
  writeFileSync("public/data/scorecard.csv", asTable(card.rows));
}

/** The rows for a spreadsheet, in percent. docs/SCORECARD.md explains the columns. */
function asTable(rows: Row[]): string {
  const percent = (x: number) => +(100 * (Math.exp(x) - 1)).toFixed(1);
  const quote = (cell: string | number) => (/[",]/.test(`${cell}`) ? `"${`${cell}`.replaceAll('"', '""')}"` : `${cell}`);
  const lines = rows.map((r) => ({
    country: nameOf.get(r.country)!,
    iso3: r.country,
    year: r.year,
    policy: r.title,
    found_by: r.set === "known" ? "laws and news" : "a program",
    measured: r.kept ? "imports less exports" : "imports",
    years_before: `${r.baseYears[0]}-${r.baseYears.at(-1)}`,
    years_after: r.windowYears.length > 1 ? `${r.windowYears[0]}-${r.windowYears.at(-1)}` : r.windowYears[0]!,
    tonnes_before: Math.round(r.baseTonnes),
    model_percent: r.ban ? -100 : percent(r.model),
    model_low_percent: r.ban ? "" : percent(r.low),
    model_high_percent: r.ban ? "" : percent(r.high),
    happened_percent: percent(r.happened),
    first_year_percent: percent(r.firstYear),
    own_change_percent: percent(r.raw),
    happened_by_its_own_weights_percent: r.own ? percent(r.own.happened) : "",
    normal_times: +Math.exp(r.normal).toFixed(2),
    verdict: r.ban ? "" : verdict(r),
    in_the_score: isScored(r) ? "yes" : r.ban ? "no: a ban" : r.seen ? "no: its result was known" : "no: the tax had not changed that way",
    compared_with: r.controls.join(" "),
    from: r.wholeWorld ? "the whole world" : "the same region",
    note: r.takenOut?.why ?? r.corrected?.why ?? r.caution,
  }));
  return [Object.keys(lines[0]!), ...lines.map((line) => Object.values(line).map(quote))].map((cells) => cells.join(",")).join("\n") + "\n";
}
