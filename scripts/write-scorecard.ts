// Writes docs/SCORECARD.md from the scores, so that no number in it is typed by hand.
//   node scripts/write-scorecard.ts [scores.json docs/SCORECARD.md]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { RwandaRecords, Yearly } from "../src/data/format.ts";
import { isScored, verdict, type Fit, type Forecast, type Row, type Scorecard, type Source } from "../src/data/scorecard.ts";
import { average, middleOfOthers, stayedIn } from "../src/site/pages/scorecard/lines.ts";
import { answer, atFirst, corrections, dependsOnWeights, inDollars, overall, ownCustoms, perPolicy, sameInDollars, sameModel } from "../src/site/pages/scorecard/words.ts";

const [from = "public/data/scorecard.json", to = "docs/SCORECARD.md"] = process.argv.slice(2);
const read = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8"));
const card = read<Scorecard>(from);
const names = new Map(read<{ id: string; name: string }[]>("public/data/countries.json").map((c) => [c.id, c.name]));

/** -0.69 becomes -50%. A rise past double reads better as a multiple. */
const change = (x: number) => {
  const factor = Math.exp(x);
  if (factor >= 2) return `${factor.toFixed(1)} times`;
  const percent = Math.round((factor - 1) * 100);
  return `${percent > 0 ? "+" : ""}${percent}%`;
};
const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");

const line = (r: Row) => [
  names.get(r.country) ?? r.country,
  String(r.year),
  r.title + (r.kept ? " (what stayed in the country)" : ""),
  `${change(r.model)} (${change(r.low)} to ${change(r.high)})`,
  change(r.happened),
  `within ${Math.exp(r.normal).toFixed(1)} times`,
  r.ban ? "Not scored" : verdict(r),
  [
    r.corrected ? `${r.corrected.why} First tested as "${r.corrected.was.title}", when the model said ${change(r.corrected.was.model)}.` : r.caution,
    plain(ownCustoms(r, names.get(r.country)!) ?? ""),
  ].filter(Boolean).join(" "),
];
const HEAD = ["Country", "Year", "Policy", "Model said (range)", "What happened", "Normal ups and downs", "Verdict", "What else was going on"];
const show = (rows: Row[]) => table(HEAD, rows.map(line));

const scored = card.rows.filter(isScored);
const inSet = (set: Row["set"]) => scored.filter((r) => r.set === set);
const GROUPS = ["all", "known", "record"] as const;
const two = (x: number) => x.toFixed(2);
const between = ({ low, high }: { low: number; high: number }, show = two) => `${show(low)} to ${show(high)}`;
/** The ends of the slope's range. The upper one moves by about 1 with other draws of luck. */
const whole = (x: number) => String(Math.round(x) || 0);
/** One line of the table of scores: a label, and something about each group of tests that is large enough. */
const score = (label: string, show: (fit: Fit) => string) => [
  label,
  ...GROUPS.map((group) => (card.fits[group] ? show(card.fits[group]) : "too few")),
];
/** The page's sentences, with the plain signs that this file uses. */
const plain = (sentence: string) => sentence.replaceAll("’", "'").replace(/[“”]/g, '"').replaceAll("−", "-");

/** Whether a test is in range can depend on whose weights are right. */
const byWeights = dependsOnWeights(card.rows, (id) => names.get(id) ?? id);

/** Section 10.6, estimated by `python -m bale.epsilon ../data/epsilon.csv`. */
const estimates = readFileSync("data/epsilon.csv", "utf8").trim().split("\n").slice(1).map((l) => {
  const [tariff, method, ...numbers] = l.split(",");
  const [value, , low, high, countries, rows] = numbers.map(Number) as [number, number, number, number, number, number];
  return { today: tariff === "today", method: method === "logs" ? "least squares" : "Poisson", value, low, high, countries, rows };
});
const leftOut = readFileSync("data/changes-left-out.csv", "utf8").trim().split("\n").length - 1;
const all = (x: number) => estimates.every((e) => !e.today || (e.low <= x && x <= e.high));
if (!all(0) || !all(1)) throw new Error("The sentence below about epsilon no longer fits the estimates.");

const nameOf = (id: string) => names.get(id) ?? id;
/** Section 11: the check that was added after the scores. */
const dollars = () => `## The same tests in dollars

${plain(inDollars(card, nameOf))}

${table(
  ["Country", "Year", "Model said, in dollars", "What happened, in dollars", "Normal ups and downs", "Verdict in dollars", "Verdict in tonnes"],
  card.dollars!.rows.map((there) => {
    const here = card.rows.find((r) => r.id === there.id)!;
    return [nameOf(here.country), String(here.year), `${change(there.model)} (${change(there.low)} to ${change(there.high)})`, change(there.happened), `within ${Math.exp(there.normal).toFixed(1)} times`, verdict(there), verdict(here)];
  }),
)}

`;
const links = (sources: Source[]) => sources.map((s) => `[${s.title}](${s.url})`).join("; ");
const sets = corrections(card);
/** Section 10.5, rule 2: a bug fix reruns everything, and the old and new scores are both kept. */
const corrected = () => `## Corrections

The first scores were made on December 22, 2026, and are kept in [first-scores.json](../data/first-scores.json). A review the next day found two mistakes in the data. Every set of scores is here, so that anyone can see what the corrections did to them. ${plain(sameModel(sets))}

${table(
  ["", ...sets.map((s) => s.name)],
  [
    ["Tests", ...sets.map((s) => String(s.fit.tests))],
    ["Could be judged", ...sets.map((s) => String(s.judged))],
    ["Inside the model's range", ...sets.map((s) => String(s.fit.inRange))],
    ["**Skill**", ...sets.map((s) => `**${two(s.fit.skill)}**`)],
    ["A perfect model would get", ...sets.map((s) => between(s.fit.perfect.skill))],
    ["**Slope**", ...sets.map((s) => `**${two(s.fit.slope)}**`)],
    ["A perfect model would get", ...sets.map((s) => between(s.fit.perfect.slope, whole))],
  ],
)}

- **The weights.** The old rule for repairing weights had replaced many that were right. The new one asks what customs offices weighed ([MODEL.md](MODEL.md), section 2).
- **The taxes.** The tests were built on customs duty. Some countries also had other taxes that only imports pay, and those changed too. All ${sets[0]!.fit.tests} changes were checked for them, whatever they had scored: [import-taxes.md](research/import-taxes.md). One that breaks a rule of [section 10.1](MODEL.md) with every import tax counted is no longer a test, and one that stays has the rates it really had. Those rules are older than the scores.
- **Four missing tariffs.** On December 24 the tariffs of Serbia, of Serbia and Montenegro, of Taiwan and of Sudan before 2012 were added. The World Bank files them under numbers of its own, so nobody had asked for them. Every column but the first was worked out again. Sudan's tariff had changed, so it is no longer one of the countries that the tests around 2005 are compared with. No verdict changed, and the skill stayed the same to three decimals.
${calls.length ? closeCalls() : ""}
`;
const calls = card.closeCalls?.calls ?? [];
const closeCalls = () => `- **The close calls.** These decisions were near a rule. The last columns show the scores with each of them decided the other way.

${table(
  ["Change", "Decided", "Why it was close"],
  calls.map(({ id, why }) => {
    const r = card.rows.find((row) => row.id === id)!;
    return [`${names.get(r.country) ?? r.country} ${r.year}`, r.takenOut ? "taken out" : "still a test", why];
  }),
)}
`;
const out = card.rows.filter((r) => r.takenOut);
const takenOut = () => `## Taken out after the first scores

Each of these was a test at first. Better sources show that with every import tax counted, the change was too small, came in another year, came right after another one or never happened.

${table(
  ["Country", "Year", "As tested", "Why it is not a test", "What it had scored", "Sources"],
  out.map((r) => [
    names.get(r.country) ?? r.country,
    String(r.year),
    r.title,
    r.takenOut!.why,
    `${verdict(r)}: the model said ${change(r.model)}, and it was ${change(r.happened)}`,
    links(r.takenOut!.sources),
  ]),
)}

`;

/** What its own records and its neighbors do to Rwanda's two results. */
function aboutRwanda([imports, stayed]: Row[]): string {
  if (!imports || !stayed) return "";
  const own = read<RwandaRecords>("public/data/rwanda.json");
  const yearly = read<Yearly>("public/data/yearly.json");
  const [below, rest] = [true, false].map((minus) => stayed.windowYears.filter((year) => stayedIn(own, year) < 0 === minus)) as [number[], number[]];
  const mean = (years: number[]) => average(years.map((year) => stayedIn(own, year)));
  // Next to similar countries, as the row itself is.
  const without = Math.log(mean(rest) / mean(stayed.baseYears)) - (stayed.raw - stayed.happened);
  const alone = imports.raw - middleOfOthers(imports, yearly, ["COD"]);
  if (below.join() !== "2019" || without > stayed.low || !imports.controls.includes("COD")) throw new Error("The sentences below about Rwanda no longer fit its records.");
  return `- **What stayed** is an average of three years, and in 2019 Rwanda's records have more going out than coming in. Without that year it is ${change(without)} next to similar countries, and not ${change(stayed.happened)}. That is still outside the model's range.
- **DR Congo is one of the similar countries**, though it received most of what Rwanda sent on. Without it, imports are ${change(alone)} and not ${change(imports.happened)}.`;
}

/** The columns of the spreadsheet that need a word: scripts/score.ts, asTable. */
const COLUMNS = {
  measured: "Imports, or imports less exports from the country's own records",
  years_before: "The years that the change is measured from",
  tonnes_before: "Average tonnes in those years",
  "model_percent, with low and high": "What the model said, and the middle 90% of its range",
  happened_percent: "What happened, next to similar countries",
  first_year_percent: "The same, for the first full year alone",
  own_change_percent: "The country's own change, before similar countries are taken off",
  normal_times: "Nine in ten similar countries moved by less than this many times, up or down",
  in_the_score: "Whether the row counts, and why not",
  compared_with: "The similar countries, by their three-letter codes",
};

/** -0.09 becomes "9% less". */
const lessOrMore = (x: number) => `${Math.abs(Math.round((Math.exp(x) - 1) * 100))}% ${x < 0 ? "less" : "more"}`;
const FORECAST = "public/data/forecast.json";
const years = (list: number[]) => `${list[0]} to ${list.at(-1)}`;
function onRecord({ made, about, country, model, low, high, normal, baseYears, windowYears, sources }: Forecast): string {
  const day = new Date(`${made}T12:00`).toLocaleDateString("en-US", { dateStyle: "long" });
  return `## A forecast on the record

${about} The model expects ${names.get(country)} to buy ${lessOrMore(model)} in ${years(windowYears)} than in ${years(baseYears)}, compared with similar countries. The range is ${lessOrMore(low)} to ${lessOrMore(high)}. This was written down on ${day}, before anyone could know, and it will not be changed.

Nine in ten similar countries moved by up to ${Math.exp(normal).toFixed(1)} times by themselves over as many years, so one country cannot settle much either way.

Sources: ${links(sources)}.

`;
}

const text = `# Scorecard

Written by \`scripts/write-scorecard.ts\` from \`${from}\`. The rules are in section 10 of [MODEL.md](MODEL.md). They, the list of tests and the model's numbers were fixed in commit \`${card.rules}\`, before the model was run on any of these changes.${sets.length ? " What was corrected since is below." : ""}

## What the tests show

${plain([answer(card.rows), sameInDollars(card, nameOf), atFirst(card)].filter(Boolean).join(" "))} A change stands out here when it is bigger than nine in ten that happen by themselves, so luck alone would make about ${Math.round(scored.length / 10)} in ${scored.length} stand out.

${table(
  ["", "All", "Found in laws and news", "Found by a program"],
  [
    score("Tests", (f) => String(f.tests)),
    score("Inside the model's range", (f) => String(f.inRange)),
    score("A perfect model would get", (f) => between(f.perfect.inRange, whole)),
    score("**Skill**", (f) => `**${two(f.skill)}**`),
    score("A perfect model would get", (f) => between(f.perfect.skill)),
    score("**Slope**", (f) => `**${two(f.slope)}**`),
    score("A perfect model would get", (f) => between(f.perfect.slope, whole)),
    score("Luck alone gives", (f) => between(f.luck, whole)),
    score("Luck does as well", (f) => `${Math.round(f.luck.share * 100)}% of the time`),
    score("Closer than guessing no change", (f) => String(f.closer)),
  ],
)}

- **Skill:** 0 is no better than guessing that nothing happens. 1 would be perfect if nothing but tariffs moved trade.
- **Slope:** 1 means trade moved as much as the model said, 0 means the model's numbers say nothing, 2 means trade moved twice as much.
${byWeights ? `- **Inside the model's range:** ${plain(byWeights)}\n` : ""}- **A perfect model** still misses, because trade moves for many other reasons. The lines above show where 90% of models that were exactly right would land. A score inside those lines can't be told apart from a perfect one. The lines come from 2,000 draws of luck. With other draws, the upper end for the slope moves by about 1, so those are whole numbers.
- **Together:** ${card.fits.all ? plain(`${overall(card.fits.all)} ${perPolicy(card)}`.trim()) : "there are too few tests to say."}
- **These tests are weak**, and that was known before they were run ([MODEL.md](MODEL.md), section 10.5). They can show that the model is badly wrong. They cannot show that it is right.

${card.dollars ? dollars() : ""}${sets.length ? corrected() : ""}## The tests

In the tables below, **what happened** is the change in tonnes compared with similar countries over the same years. **Normal ups and downs** is how far nine in ten of those countries moved when no tariff changed.

### Policy changes found in laws and news

How imports moved was already known when these were sorted, so they count for less.

${show(inSet("known"))}

### Big tariff changes on record

A program picked these from tariffs and earlier trade alone. By its rules it left out [${leftOut} others](../data/changes-left-out.csv).

${show(inSet("record"))}

${out.length ? takenOut() : ""}## Rwanda, already seen

Its figures were known before the model's numbers were set, so it is in no score.

${aboutRwanda(card.rows.filter((r) => r.seen))}

${show(card.rows.filter((r) => r.seen))}

## Bans, not scored

The model says a ban stops all trade. What happened shows how well it was enforced.

${show(card.rows.filter((r) => r.ban))}

${existsSync(FORECAST) ? onRecord(JSON.parse(readFileSync(FORECAST, "utf8"))) : ""}## What the data say about \`epsilon\`

\`epsilon\` is how much less people buy when used clothes cost more. The model uses 1.0, with a range of 0.5 to 2.0, and that is a guess. By the rules in section 10.6, fixed beforehand, the tariffs and imports of ${estimates[0]!.countries} countries since 1996 give:

${table(
  ["", "Answer", "95% range"],
  estimates.map((e) => [`${e.today ? "`epsilon`" : "Check: a tariff three years ahead, which should give 0"}, by ${e.method}`, two(e.value), between(e)]),
)}

Least squares is the main estimate. Both ranges for \`epsilon\` include 1. They also include 0, so these data can't settle it.

## Not tested

${table(
  ["Countries", "Policy", "Date", "Why not"],
  card.notScored.map((e) => [e.countries.map((c) => names.get(c) ?? c).join(", "), e.title, e.effective, e.why]),
)}

## The spreadsheet

[scorecard.csv](../public/data/scorecard.csv) has every row above. Changes are in percent, so -50 is half. The columns whose names don't explain themselves:

${table(["Column", "What it holds"], Object.entries(COLUMNS).map(([name, what]) => [name.replace(/^\w+/, "`$&`"), what]))}
`;
writeFileSync(to, text);
console.log(`${card.rows.length} rows written to ${to}`);
