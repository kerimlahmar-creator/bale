// The numbers in README.md are typed by hand, so they are worked out again here. When the data move, this says which
// sentence has to follow.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Country, RwandaRecords } from "../src/data/format.ts";
import { isScored, verdict, type Forecast, type Scorecard } from "../src/data/scorecard.ts";
import { average, stayedIn } from "../src/site/pages/scorecard/lines.ts";

const read = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8"));
const readme = readFileSync("README.md", "utf8");
const says = (words: string) => expect(readme.includes(words), `README.md has to say: ${words}`).toBe(true);
const card = read<Scorecard>("public/data/scorecard.json");
const first = read<Pick<Scorecard, "fits" | "rows">>("data/first-scores.json");
const forecast = read<Forecast>("public/data/forecast.json");
const rwanda = read<RwandaRecords>("public/data/rwanda.json");

const row = (id: string) => card.rows.find((r) => r.id === id)!;
/** The size of a change in percent, from its logarithm. */
const percent = (ln: number) => `${Math.round(Math.abs(Math.exp(ln) - 1) * 100)}%`;
/** How far the average of these years is below that of 2013 to 2015, in percent. */
const below = (of: (year: number) => number, years: number[]) => percent(Math.log(average(years.map(of)) / average([2013, 2014, 2015].map(of))));
const two = (x: number) => x.toFixed(2);
const tonnes = (x: number) => Math.round(x).toLocaleString("en-US");

describe("the README", () => {
  it("has the scores of today, and the first one", () => {
    const tests = card.rows.filter(isScored);
    const { skill, perfect } = card.fits.all!;
    const algeria = row("DZA-2002");
    says(`scored on ${first.fits.all!.tests} real tariff changes`);
    const judged = first.rows.filter((r) => isScored(r) && verdict(r) !== "Can't tell");
    expect(judged.some((r) => verdict(r) === "In range")).toBe(false);
    says(`Only ${judged.length} of those could be judged, and the model was wrong about both`);
    expect(judged.filter((r) => row(r.id).takenOut)).toHaveLength(1);
    says(`took ${card.rows.filter((r) => r.takenOut).length} tests out, one of those ${judged.length} among them`);
    says(`After ${tests.filter((r) => verdict(r) === "Can't tell").length} of the ${tests.length} changes, trade moved no more than it often does by itself`);
    says(`for ${tests.filter((r) => r.set === "known").length} of the ${tests.length}, how imports had moved was already known`);
    says(`That is ${two(skill)}, where guessing "nothing happens" gets 0. A model that was exactly right would get between ${two(perfect.skill.low)} and ${two(perfect.skill.high)}`);
    const policies = card.onePerPolicy!.skill;
    says(`that becomes ${two(policies.low)} to ${two(policies.high)}`);
    says(`The first score was ${two(first.fits.all!.skill)}`);
    says(`its imports would grow by ${percent(algeria.model)}`);
    expect(Math.round(Math.exp(algeria.happened))).toBe(10);
    says("they grew to ten times as much");
    const other = card.dollars!.rows.filter((r) => verdict(r) !== verdict(row(r.id))).map((r) => [r.id, verdict(r)]);
    expect(other).toEqual([["eac-2016-burundi", "Wrong way"], ["DZA-2002", "Can't tell"]]); // "in dollars it looks no better"
  });

  it("has what the model says for Rwanda and Uganda", () => {
    const [bought, stayed] = [row("eac-2016-rwanda"), row("eac-2016-rwanda-kept")];
    says(`cuts purchases by ${percent(bought.model)} (${percent(bought.high)} to ${percent(bought.low)}). Next to similar countries, imports fell by ${percent(bought.happened)}`);
    says(`What stayed in the country fell by ${percent(stayed.happened)}, so`);
    says(`brings in ${Math.exp(bought.collected!.model).toFixed(1)} times as much as in 2013 to 2015, and by the tonnes that customs cleared to stay, it brought in ${percent(bought.collected!.happened)} less in 2017 to 2019 than in 2015, and about as much in 2020 and 2021`);
    expect(Math.abs(Math.exp(bought.collected!.later.happened) - 1)).toBeLessThan(0.1);
    expect([bought.windowYears, bought.collected!.later.years]).toEqual([[2017, 2018, 2019], [2020, 2021]]);
    says(`will cut its imports by ${percent(forecast.model)} (${percent(forecast.high)} to ${percent(forecast.low)}) in ${forecast.windowYears[0]} to ${forecast.windowYears.at(-1)}`);
  });

  it("has Rwanda's own records", () => {
    const month = (year: number, n: number) => rwanda.months.imports[(year - rwanda.months.from) * 12 + n - 1]!;
    const imports = (year: number) => rwanda.imports[rwanda.years.indexOf(year)]!;
    const stayed = (year: number) => stayedIn(rwanda, year);
    says(`from ${tonnes(month(2016, 6))} tonnes in June to ${tonnes(month(2016, 7))} in July`);
    says(`over the years, imports fell by ${below(imports, [2017, 2018, 2019])}`);
    says(`If Rwanda's are right, what stayed in the country fell by ${below(stayed, [2017, 2018, 2019])}, or by ${below(stayed, [2017, 2018])} without 2019`);
    expect(stayed(2019)).toBeLessThan(0);
    says(`over all eight years to 2024 the fall was ${below(stayed, [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024])}`);
    expect(below(stayed, [2022, 2023])).toBe("50%");
    says("In 2022 and 2023 about half as much as before the tariff was staying again");
  });

  it("has the size of the globe and the answer of its own example", () => {
    says(`any of ${read<Country[]>("public/data/countries.json").length} places`);
    const answer = execFileSync("node", ["src/model/cli.ts", "--country", "KEN", "--duty", "2.5/kg"], { encoding: "utf8" });
    for (const line of [/^Kenya +before.*$/m, /^Imports, tonnes.*$/m]) says(line.exec(answer)![0]);
  });
});
