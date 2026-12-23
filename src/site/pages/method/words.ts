// The method page's figures, worked out from the data files, so that the page can't fall behind them.
import type { Row } from "../../../data/scorecard.ts";
import { percent } from "../../numbers.ts";
import { answer, isScored, two } from "../scorecard/words.ts";

/** The lines of a small CSV file, by the names of its columns. These files have no commas inside a value. */
function linesOf(csv: string): Record<string, string>[] {
  const [names, ...lines] = csv.trim().split(/\r?\n/).map((line) => line.split(","));
  return lines.map((line) => Object.fromEntries(names!.map((name, n) => [name, line[n]!])));
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** data/cleaning-report.csv: how much of the dollars had a weight that was replaced, over all years. */
export function repaired(csv: string): string {
  const years = linesOf(csv).map((y) => ({ dollars: Number(y.value_kusd), share: Number(y.share_of_value_replaced) }));
  return percent(sum(years.map((y) => y.dollars * y.share)) / sum(years.map((y) => y.dollars)));
}

/** data/epsilon.csv: what trade and tariffs themselves say about the first number. The main estimate is the one on logs. */
export function estimated(csv: string): string {
  const main = linesOf(csv).find((e) => e.tariff === "today" && e.method === "logs")!;
  const [value, low, high] = [main.epsilon, main.low, main.high].map((x) => two(Number(x)));
  return `The tariffs and imports of ${main.countries} countries from 1996 to 2023 give ${value}, but anything from ${low} to ${high} would fit them too (the 95% confidence interval).`;
}

/** The scorecard's answer, and why its tests are weak. The answer is left out until it has loaded. */
export function tested(rows: Row[] = []): string {
  const sizes = rows.filter(isScored).map((r) => Math.abs(Math.exp(r.model) - 1));
  const other = "trade often moves more than that for other reasons.";
  if (!sizes.length) return `The tests are weak: a tariff should move trade a little, and ${other}`;
  return `${answer(rows)} The tests are weak: by the model these changes move trade by ${percent(Math.min(...sizes))} to ${percent(Math.max(...sizes))}, and ${other}`;
}
