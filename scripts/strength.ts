// Could a better test settle how strongly countries react? How often a test on the tariff changes in data/law-changes.csv
// would tell a model that is exactly right from a world in which nobody reacts at all.
//   node scripts/strength.ts
//
// It never reads what trade did after one of these changes. "Luck" is what imports did in quiet years, when no tariff
// changed (scripts/quiet-years.ts), and the model's answers need only the trade from before each change.
import { readFileSync } from "node:fs";
import { MIDDLE } from "../src/model/draws.ts";
import { countries, loadBase } from "../src/model/node.ts";
import { outcomeOf } from "../src/model/outcome.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import type { Duty } from "../src/model/types.ts";
import { average, comparing, percentile, span, TONNES, tonnesIn } from "./compare.ts";
import { rowsOf } from "./csv.ts";

const DRAWS = 20_000;
const changes = rowsOf("law-changes.csv").map(([id, from, to, percent, perKg, rule, newPercent, newPerKg, newRule, free]) => {
  const duty = (p: string, k: string, r: string): Duty => ({ percent: Number(p) / 100, perKg: Number(k), rule: r as Duty["rule"] });
  // A change that begins in the first weeks of January counts from that year, any other from the year after it.
  const whole = (date: string) => Number(date.slice(0, 4)) + (date.slice(5, 7) === "01" ? 0 : 1);
  return {
    id: id!,
    year: Number(from!.slice(0, 4)),
    first: whole(to!),
    before: { ...duty(percent!, perKg!, rule!), deals: Object.fromEntries(free!.split(" ").filter(Boolean).map((s) => [s, 0])) },
    after: duty(newPercent!, newPerKg!, newRule!),
  };
});

/** What the model says the change does to a country's tonnes, as a logarithm. */
const answers = changes.map(({ id, year, before, after }) => {
  const base = loadBase(span(year - 3, year - 1), { [id]: before });
  const policy = policyFor(base, { changes: [{ kind: "duty", importers: [id], exporters: "general", duty: after }] });
  const { tonnes } = outcomeOf(base, policy, solve(base, policy, MIDDLE), MIDDLE).importers.find((c) => c.id === id)!;
  return Math.log(tonnes.after / tonnes.before);
});

const { quiet, measure } = comparing(JSON.parse(readFileSync("src/model/events/known.json", "utf8")).events);
const touched = (id: string, from: number, to: number) => changes.some((c) => c.id === id && c.year <= to && c.first + 2 >= from);
/** What imports did by themselves, next to similar countries, when the years after start `gap` years later. */
const luck = new Map<number, number[]>();
for (const gap of new Set(changes.map((c) => c.first - c.year))) {
  const moves: number[] = [];
  for (const year of span(1998, 2021 - gap)) {
    const last = year + gap + 2;
    for (const { id } of countries) {
      if (average(id, span(year - 3, year - 1)) < TONNES || !quiet(id, year, last) || touched(id, year - 3, last)) continue;
      if (span(year + gap, last).every((y) => tonnesIn(id, y) > 0)) moves.push(measure(id, year, year + gap).row.happened);
    }
  }
  luck.set(gap, moves);
}

/** Always the same draws, so that the numbers don't change from one run to the next. */
let state = 630900;
const random = () => {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return state / 2 ** 32;
};
/** The share of right models that beat 95% of what luck gives alone. 1 is "as strong as the model says". */
function strength(sizes: number[], gaps: number[]) {
  const all = sizes.reduce((sum, s) => sum + s * s, 0);
  const byLuck = Array.from({ length: DRAWS }, () => {
    const pull = (s: number, k: number) => {
      const moves = luck.get(gaps[k]!)!;
      return (random() < 0.5 ? -s : s) * moves[Math.floor(random() * moves.length)]!;
    };
    return sizes.reduce((sum, s, k) => sum + pull(s, k), 0) / all;
  });
  const bar = percentile(byLuck, 0.95);
  return { bar, told: byLuck.filter((b) => 1 + b > bar).length / DRAWS };
}

const gaps = changes.map((c) => c.first - c.year);
const now = strength(answers, gaps);
changes.forEach((c, k) => console.log(`${c.id} ${c.year}: the model says ${(100 * (Math.exp(answers[k]!) - 1)).toFixed(0)}% tonnes`));
console.log(`${changes.length} changes. Luck alone reaches ${now.bar.toFixed(1)} times the model's own answer in one case out of 20.`);
console.log(`A model that is exactly right would be told from no reaction ${(100 * now.told).toFixed(0)}% of the time.`);
for (const more of [5, 10, 20]) {
  const size = -0.2; // a price up by 25%, with the middle numbers
  const { told } = strength([...answers, ...Array<number>(more).fill(size)], [...gaps, ...Array<number>(more).fill(1)]);
  console.log(`With ${more} more changes of a quarter of the price: ${(100 * told).toFixed(0)}%.`);
}
