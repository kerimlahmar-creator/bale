// Writes docs/SCORECARD.md from the scores, so that no number in it is typed by hand.
//   node scripts/write-scorecard.ts [scores.json docs/SCORECARD.md]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { verdict, type Fit, type Forecast, type Row, type Scorecard, type Verdict } from "../src/data/scorecard.ts";

const [from = "public/data/scorecard.json", to = "docs/SCORECARD.md"] = process.argv.slice(2);
const card: Scorecard = JSON.parse(readFileSync(from, "utf8"));
const names = new Map<string, string>(
  JSON.parse(readFileSync("public/data/countries.json", "utf8")).map((c: { id: string; name: string }) => [c.id, c.name]),
);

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
  r.caution,
];
const HEAD = ["Country", "Year", "Policy", "Model said (range)", "What happened", "Normal ups and downs", "Verdict", "What else was going on"];
const show = (rows: Row[]) => table(HEAD, rows.map(line));

const scored = card.rows.filter((r) => !r.ban && !r.seen);
const inSet = (set: Row["set"]) => scored.filter((r) => r.set === set);
const GROUPS = ["all", "known", "record"] as const;
const two = (x: number) => x.toFixed(2);
const between = ({ low, high }: { low: number; high: number }, show = two) => `${show(low)} to ${show(high)}`;
/** One line of the table of scores: a label, and something about each group of tests that is large enough. */
const score = (label: string, show: (fit: Fit) => string) => [
  label,
  ...GROUPS.map((group) => (card.fits[group] ? show(card.fits[group]) : "too few")),
];
const words = Map.groupBy(scored, verdict);
const count = (word: Verdict) => words.get(word)?.length ?? 0;
const judged = scored.length - count("Can't tell");
const and = (list: string[]) => list.join(", ").replace(/, ([^,]*)$/, " and $1");
const outcomes = and(
  [
    [count("In range"), "in range for"],
    [count("Too weak"), "too weak for"],
    [count("Too strong"), "too strong for"],
    [count("Wrong way"), "wrong about the direction for"],
  ].flatMap(([n, words]) => (n ? [`${words} ${n}`] : [])),
);

/** Section 10.6, estimated by `python -m bale.epsilon ../data/epsilon.csv`. */
const estimates = readFileSync("data/epsilon.csv", "utf8").trim().split("\n").slice(1).map((l) => {
  const [tariff, method, ...numbers] = l.split(",");
  const [value, , low, high, countries, rows] = numbers.map(Number) as [number, number, number, number, number, number];
  return { today: tariff === "today", method: method === "logs" ? "least squares" : "Poisson", value, low, high, countries, rows };
});
const leftOut = readFileSync("data/changes-left-out.csv", "utf8").trim().split("\n").length - 1;
const all = (x: number) => estimates.every((e) => !e.today || (e.low <= x && x <= e.high));
if (!all(0) || !all(1)) throw new Error("The sentence below about epsilon no longer fits the estimates.");

/** -0.09 becomes "9% less". */
const lessOrMore = (x: number) => `${Math.abs(Math.round((Math.exp(x) - 1) * 100))}% ${x < 0 ? "less" : "more"}`;
const FORECAST = "public/data/forecast.json";
const years = (list: number[]) => `${list[0]} to ${list.at(-1)}`;
function onRecord({ made, about, country, model, low, high, normal, baseYears, windowYears, sources }: Forecast): string {
  const day = new Date(`${made}T12:00`).toLocaleDateString("en-US", { dateStyle: "long" });
  return `## A forecast on the record

${about} The model expects ${names.get(country)} to buy ${lessOrMore(model)} in ${years(windowYears)} than in ${years(baseYears)}, compared with similar countries. The range is ${lessOrMore(low)} to ${lessOrMore(high)}. This was written down on ${day}, before anyone could know, and it will not be changed.

Nine in ten similar countries moved by up to ${Math.exp(normal).toFixed(1)} times by themselves over as many years, so one country cannot settle much either way.

Sources: ${sources.map((s) => `[${s.title}](${s.url})`).join("; ")}.

`;
}

const text = `# Scorecard

Written by \`scripts/write-scorecard.ts\` from \`${from}\`. The rules are in section 10 of [MODEL.md](MODEL.md). They, the list of tests and the model's numbers were fixed in commit \`${card.rules}\`, before the model was run on any of these changes.

## What the tests show

Most of these tariffs are too small to see in yearly trade data. In ${count("Can't tell")} of the ${scored.length} cases, trade moved no more than it moves by itself, so they can't be judged. Of the other ${judged}, the model was ${outcomes}. A change stands out here when it is bigger than nine in ten that happen by themselves, so luck alone would make about ${Math.round(scored.length / 10)} in ${scored.length} stand out.

${table(
  ["", "All", "Found in laws and news", "Found by a program"],
  [
    score("Tests", (f) => String(f.tests)),
    score("Inside the model's range", (f) => String(f.inRange)),
    score("A perfect model would get", (f) => between(f.perfect.inRange, (x) => String(Math.round(x)))),
    score("**Skill**", (f) => `**${two(f.skill)}**`),
    score("A perfect model would get", (f) => between(f.perfect.skill)),
    score("**Slope**", (f) => `**${two(f.slope)}**`),
    score("A perfect model would get", (f) => between(f.perfect.slope)),
    score("Luck alone gives", (f) => between(f.luck)),
    score("Luck does as well", (f) => `${Math.round(f.luck.share * 100)}% of the time`),
    score("Closer than guessing no change", (f) => String(f.closer)),
  ],
)}

- **Skill:** 0 is no better than guessing that nothing happens. 1 would be perfect if nothing but tariffs moved trade.
- **Slope:** 1 means trade moved as much as the model said, 0 means the model's numbers say nothing, 2 means trade moved twice as much.
- **A perfect model** still misses, because trade moves for many other reasons. The lines above show where 90% of models that were exactly right would land. A score inside those lines can't be told apart from a perfect one.
- **These tests are weak**, and that was known before they were run ([MODEL.md](MODEL.md), section 10.5). They can show that the model is badly wrong. They cannot show that it is right.

In the tables below, **what happened** is the change in tonnes compared with similar countries over the same years. **Normal ups and downs** is how far nine in ten of those countries moved when no tariff changed.

## Policy changes found in laws and news

The person who sorted these had already seen how imports moved, so they count for less.

${show(inSet("known"))}

## Big tariff changes on record

A program picked these from tariffs and earlier trade alone. By its rules it left out [${leftOut} others](../data/changes-left-out.csv).

${show(inSet("record"))}

## Rwanda, already seen

Its figures were known before the model's numbers were set, so it is in no score.

- **What stayed** is an average of three years, and in 2019 Rwanda's records have more going out than coming in. Without that year the fall is 94%, still outside the model's range.
- **DR Congo is one of the similar countries**, though it received most of what Rwanda sent on. Without it, imports fell by 39% and not 40%.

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
`;
writeFileSync(to, text);
console.log(`${card.rows.length} rows written to ${to}`);
