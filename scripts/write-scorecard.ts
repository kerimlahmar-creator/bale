// Writes docs/SCORECARD.md from the scores, so that no number in it is typed by hand.
//   node scripts/write-scorecard.ts [scores.json docs/SCORECARD.md]
import { readFileSync, writeFileSync } from "node:fs";
import { verdict, type Fit, type Row, type Scorecard } from "../src/data/scorecard.ts";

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

const fitLine = (name: string, fit: Fit | null) =>
  fit
    ? [name, String(fit.tests), `${fit.inRange} of ${fit.tests}`, `${fit.closer} of ${fit.tests}`, fit.skill.toFixed(2), fit.slope.toFixed(2),
       `${fit.luck.low.toFixed(2)} to ${fit.luck.high.toFixed(2)}`, `${Math.round(fit.luck.share * 100)}%`]
    : [name, "too few", "", "", "", "", "", ""];

const scored = card.rows.filter((r) => !r.ban && !r.seen);
const text = `# Scorecard

Written by \`scripts/write-scorecard.ts\` from \`${from}\`. The rules are in section 10 of [MODEL.md](MODEL.md). They, the list of tests and the model's numbers were fixed in commit \`${card.rules}\`, before the model was run on any of these changes.

## All tests together

${table(
  ["Tests", "How many", "In the model's range", "Closer than guessing no change", "Skill", "Slope", "Slopes that luck gives", "Luck does as well"],
  [fitLine("All", card.fits.all), fitLine("Found in laws and news", card.fits.known), fitLine("Every big change on record", card.fits.record)],
)}

- **Skill:** 0 is no better than guessing that nothing happens, 1 is perfect, below 0 is worse than that guess.
- **Slope:** 1 means trade moved as much as the model said, 0 means the model's numbers say nothing, 2 means trade moved twice as much.
- **What happened** is the change in tonnes compared with similar countries over the same years. **Normal ups and downs** is how far nine in ten of those countries moved when no tariff changed.

## Policy changes found in laws and news

${show(scored.filter((r) => r.set === "known"))}

## Every big tariff change on record

${show(scored.filter((r) => r.set === "record"))}

## Rwanda, already seen

Its figures were known before the model's numbers were set, so it is in no score.

${show(card.rows.filter((r) => r.seen))}

## Bans, not scored

The model says a ban stops all trade. What happened shows how well it was enforced.

${show(card.rows.filter((r) => r.ban))}

## Not tested

${table(["Policy", "Date", "Why not"], card.notScored.map((e) => [e.title, e.effective, e.why]))}
`;
writeFileSync(to, text);
console.log(`${card.rows.length} rows written to ${to}`);
