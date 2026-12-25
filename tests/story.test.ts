// The words and the arithmetic of the scorecard and the Rwanda story. The scores here are made up
// (tests/fixtures/scorecard-made-up.json), so these tests say nothing about how good the model is. Rwanda's tonnes are real.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Country, RwandaRecords, Yearly } from "../src/data/format.ts";
import { verdict, type Counted, type Fit, type Forecast, type Row, type Scorecard } from "../src/data/scorecard.ts";
import { against, change, changeFrom, moved, REACH, span, spans, spot } from "../src/site/changes.ts";
import type { Atlas } from "../src/site/data.ts";
import { AFTER, AGAIN, BEFORE, FOUND, LATER, monthsOf, shortAnswer, storyOf, unknowns, whoseRecords, whyOwn, yearsOf } from "../src/site/pages/rwanda/story.ts";
import { apart, cameLate, estimated, largestOdd, nextToUnctad, notCaught, offTheList, repaired, tested } from "../src/site/pages/method/words.ts";
import { average, linesOf, middleOfOthers, stayedIn } from "../src/site/pages/scorecard/lines.ts";
import {
  answer, atFirst, byLuck, compared, corrections, curl, dependsOnWeights, drawn, enforced, forecast, inDollars, isScored, list, miss, missed, misses, MEANS, month, moreOut, others, overall, ownCustoms, perPolicy, policy, QUESTION, range, said, sameInDollars, since, sameModel, says, tooFew, two, UNCLEAR, untested, wasJudged, wasTested, WEAK,
} from "../src/site/pages/scorecard/words.ts";

const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const card = read<Scorecard>("tests/fixtures/scorecard-made-up.json");
const madeUp = read<Forecast>("tests/fixtures/forecast-made-up.json");
const records = read<RwandaRecords>("public/data/rwanda.json");
const countries = read<Country[]>("public/data/countries.json");
const yearly = read<Yearly>("public/data/yearly.json");
const atlas: Atlas = { countries, yearly, byId: new Map(countries.map((c) => [c.id, c])) };

const like = (id: string, part: Partial<Row> = {}): Row => ({ ...card.rows.find((r) => r.id === id)!, ...part });
/** A row that gets the word asked for. */
const ROWS: Record<string, Row> = {
  unclear: like("made-up-raised"),
  good: like("made-up-per-kilo"),
  weak: like("made-up-cut"),
  strong: like("made-up-undone"),
  wrong: like("made-up-one-origin"),
};
const rows = (...names: (keyof typeof ROWS)[]) => names.map((n) => ROWS[n]!);

describe("how a change is written", () => {
  const ln = Math.log;
  it.each([
    [ln(0.52), "−48%"], [ln(1.14), "+14%"], [ln(2.31), "2.3 times"], [ln(2), "2.0 times"], [ln(1.994), "+99%"], [0.001, "0%"], [-0.001, "0%"],
    // Under 1% counts as 1%, so nothing is ever down by 100%.
    [ln(0.01), "−99%"], [ln(0.0001), "−99%"],
  ])("%f is %s", (x, words) => expect(change(x)).toBe(words));
  it("goes into sentences", () => {
    expect([ln(0.52), ln(1.14), ln(2.31), 0].map(against)).toEqual([
      { much: "48% less", than: "than" }, { much: "14% more", than: "than" }, { much: "2.3 times as much", than: "as" }, { much: "about as much", than: "as" },
    ]);
    expect([ln(0.52), ln(1.14), ln(2.31), 0].map(moved)).toEqual(["fell by 48%", "rose by 14%", "rose to 2.3 times as much", "hardly changed"]);
    expect([[2017], [2022, 2023], [2017, 2018, 2019]].map(span)).toEqual(["2017", "2022 and 2023", "2017 to 2019"]);
    expect([["a"], ["a", "b"], ["a", "b", "c"]].map(list)).toEqual(["a", "a and b", "a, b and c"]);
  });
  it("puts half and double equally far from no change", () => {
    expect(spot(0, 470)).toBe(235);
    expect(spot(ln(2), 470) - 235).toBeCloseTo(100);
    expect(235 - spot(ln(0.5), 470)).toBeCloseTo(100);
    expect(spot(REACH * ln(2), 470)).toBeCloseTo(470);
  });
  it("counts less than 1% as 1%, and less than nothing too", () => {
    expect(changeFrom(200, 100)).toBeCloseTo(-ln(2));
    expect(changeFrom(200, 0)).toBeCloseTo(ln(0.01));
    expect(changeFrom(200, -50)).toBeCloseTo(ln(0.01));
  });
});

it("writes years with gaps between them", () => {
  expect([[2015], [2015, 2016], [2014, 2015, 2016], [2011, 2012, 2014], [2018, 2011, 2012, 2013, 2016], []].map(spans)).toEqual([
    "2015", "2015 and 2016", "2014 to 2016", "2011, 2012 and 2014", "2011 to 2013, 2016 and 2018", "",
  ]);
});

describe("the answer at the top of the scorecard", () => {
  it("has a row for every word", () => {
    expect(Object.values(ROWS).map(verdict)).toEqual(["Can't tell", "In range", "Too weak", "Too strong", "Wrong way"]);
  });
  it.each([
    ["unclear", rows("unclear", "unclear", "unclear"), "These tests can’t tell. After all 3 changes, trade moved no more than it often does by itself."],
    ["good", rows("unclear", "good", "good", "good"), "After 1 of 4 changes, trade moved no more than it often does by itself, so it can’t be judged. Of the other 3, the model was in range for all 3."],
    ["mixed", rows("unclear", "unclear", "good", "weak", "strong", "wrong", "weak"), "After 2 of 7 changes, trade moved no more than it often does by itself, so they can’t be judged. Of the other 5, the model was in range for 1, too weak for 2, too strong for 1 and wrong about the direction for 1."],
    ["bad", rows("unclear", "unclear", "weak", "weak", "wrong"), "After 2 of 5 changes, trade moved no more than it often does by itself, so they can’t be judged. Of the other 3, the model was in range for none, too weak for 2 and wrong about the direction for 1."],
    ["bad and clear", rows("strong", "strong"), "Of 2 changes, the model was in range for none and too strong for 2."],
    ["one judged", rows("unclear", "unclear", "wrong"), "After 2 of 3 changes, trade moved no more than it often does by itself, so they can’t be judged. For the other one, the model was wrong about the direction."],
    ["only one", rows("weak"), "For the only one, the model was too weak."],
    ["only one, unclear", rows("unclear"), "These tests can’t tell. After the only change, trade moved no more than it often does by itself."],
    ["nothing scored", [], "None of the changes could be scored."],
  ])("is honest when the result is %s", (_, list, words) => expect(answer(list)).toBe(words));
  it("counts neither Rwanda, nor the bans, nor a change that was taken out", () => {
    const out = card.rows.filter((r) => !isScored(r));
    expect(out.map((r) => r.id)).toEqual(["made-up-ban", "eac-2016-rwanda", "eac-2016-rwanda-kept", "MAR-2004"]);
    expect(answer([...rows("weak"), ...out])).toBe(answer(rows("weak")));
  });
  it("says how many would stand out by luck alone, once there are enough to say it", () => {
    const some = (all: number, clear: number) => Array.from({ length: all }, (_, n) => like("made-up-raised", { clear: n < clear }));
    expect(byLuck(some(21, 2))).toBe("By luck alone, about 2 of 21 changes would be bigger than normal ups and downs, and 2 were.");
    expect(byLuck(some(12, 1))).toBe("By luck alone, about 1 of 12 changes would be bigger than normal ups and downs, and 1 was.");
    expect(byLuck(some(14, 0))).toBe("By luck alone, about 1 of 14 changes would be bigger than normal ups and downs, and none were.");
    expect(byLuck(some(9, 4))).toBe("");
    expect(byLuck([...some(9, 4), like("made-up-ban"), like("eac-2016-rwanda-kept")])).toBe("");
  });
  it("says what the first run could tell, before tests were taken out", () => {
    const first = (verdicts: Record<string, number>) => ({ ...card, earlier: [{ ...card.earlier![0]!, verdicts }] });
    const out = card.rows.filter((r) => r.takenOut);
    expect(out.map(verdict)).toEqual(["Wrong way"]);
    expect(atFirst(first({ "Can't tell": 13, "Wrong way": 2 }))).toBe(
      "The first run had 15 tests. Of those, 2 could be judged, and the model was wrong about both. The next day, better sources took 1 test out, 1 of those 2 among them.",
    );
    expect(atFirst(first({ "Can't tell": 12, "In range": 1, "Wrong way": 2 }))).toContain("3 could be judged, and the model was in range for 1 of them.");
    expect(atFirst(first({ "Can't tell": 14, "Too weak": 1 }))).toContain("1 could be judged, and the model was wrong about it.");
    expect(atFirst(first({ "Can't tell": 15 }))).toMatch(/^The first run had 15 tests\. The next day/);
    expect(atFirst({ ...card, earlier: undefined })).toBe("");
    expect(atFirst({ ...card, rows: card.rows.filter((r) => !r.takenOut) })).toBe("");
  });
  it("says which changes get another word in dollars, at the top and in full", () => {
    const names = (id: string) => atlas.byId.get(id)?.name ?? id;
    const counted = (id: string, part: Partial<Row> = {}): Counted => like(id, part);
    const [weak, unclear, good] = [ROWS.weak!, ROWS.unclear!, ROWS.good!];
    const quiet = { clear: false, inRange: false, normal: Math.log(3.6), happened: Math.log(3.1) };
    const other = [counted(weak.id, quiet), counted(unclear.id, { happened: -weak.happened, model: weak.model, normal: 0.1, clear: true, inRange: false }), counted(good.id)];
    const dollars = { fit: { ...card.fits.all!, skill: 0.203 }, judged: 1, rows: other };
    expect(other.map(verdict)).toEqual(["Can't tell", "Wrong way", "In range"]);
    expect(sameInDollars({ ...card, dollars }, names)).toBe("That counts tonnes. In dollars, Malaysia 2012 can’t be judged, and the model was wrong about the direction for Chile 2021.");
    expect(inDollars({ ...card, dollars }, names)).toMatch(
      /^The tests count tonnes, and weights are recorded less well than dollars\. By the same rules in dollars, the skill is 0\.20 and not 0\.\d\d\. .*Malaysia 2012 becomes “Can’t tell”: imports rose to 3\.1 times as much, and normal ups and downs go up to 3\.6 times\. .*Chile 2021 becomes “Wrong way”: the model said .+, and imports .+\. This check was added after the scores had been seen\.$/,
    );
    const same = { ...dollars, rows: [counted(good.id)] };
    expect(sameInDollars({ ...card, dollars: same }, names)).toBe("");
    expect(inDollars({ ...card, dollars: same }, names)).toContain("Every change gets the same word.");
    expect([sameInDollars(card, names), inDollars(card, names)]).toEqual(["", ""]);
    // At the top it is only how many, and the page leads to the rest.
    const all = card.rows.filter(isScored).length;
    expect(since({ ...card, dollars })).toEqual({
      first: "The first run had 15 tests, and better sources took 1 of them out.",
      dollars: `In dollars instead of tonnes, 2 of the ${all} answers would be different ones.`,
    });
    expect(since({ ...card, dollars: { ...dollars, rows: other.slice(1) } }).dollars).toBe(`In dollars instead of tonnes, 1 of the ${all} answers would be a different one.`);
    expect(since({ rows: card.rows })).toEqual({ first: "", dollars: "" });
  });
  it("counts countries under one policy as one test too", () => {
    const fits = { ...card.fits, all: { ...card.fits.all!, tests: 9, skill: 0.16, perfect: { ...card.fits.all!.perfect, skill: { low: -0.12, high: 0.13 } } } };
    const said = (low: number, high: number, policies = 6) => perPolicy({ fits, onePerPolicy: { policies, skill: { low, high }, share: 0.17 } });
    expect(said(-0.3, 0.17)).toBe(
      "That counts every row as a test of its own. But the 9 rows are only 6 policies, and countries under one policy may share their luck. Counted that way, a model that was exactly right would get a skill of −0.30 to 0.17, so 0.16 no longer stands out. Luck alone would do as well 17% of the time.",
    );
    expect(said(-0.3, 0.14)).toContain("−0.30 to 0.14, and 0.16 is still outside that.");
    expect(said(-0.3, 0.17, 9)).toBe(""); // every row has a policy of its own
    expect(perPolicy({ fits })).toBe("");
  });
  it("keeps what a change that was taken out had scored", () => {
    const row = like("MAR-2004");
    expect(says(row)).toEqual({ word: "Taken out", because: "A made-up import tax of 20% was folded into the duty, so it’s 25% before and after." });
    expect(wasJudged(row)).toBe("The model said −16% and imports rose to 2.5 times as much, next to similar countries. It had been judged “Wrong way”.");
  });
  it("shows the scores before and after each correction", () => {
    const lines = corrections(card).map(({ name, fit, judged }) => [name, fit.tests, judged, fit.inRange, two(fit.skill), two(fit.slope)]);
    expect(lines).toEqual([
      ["First scores, December 22, 2026", 15, 7, 2, "0.03", "0.61"],
      ["Weights corrected", 15, 9, 3, "−0.02", "0.70"],
      ["Import taxes corrected", 14, 8, 3, "0.07", "0.84"],
      ["With the closest one put back", 15, 9, 3, "−0.02", "0.70"],
      ["Without the closest one that stayed", 13, 7, 2, "0.05", "0.80"],
    ]);
    expect(corrections({ ...card, earlier: undefined })).toEqual([]);
    expect(corrections({ ...card, closeCalls: undefined })).toHaveLength(3);
    expect(corrections({ ...card, rows: card.rows.filter((r) => !r.takenOut && !r.corrected) }).map((c) => c.name)).toEqual(["First scores, December 22, 2026", "Weights corrected"]);
  });
  it("says what a test with corrected rates had been", () => {
    const row = like("EGY-2002");
    expect(policy(row)).toBe("All import taxes, 60% to 25%");
    expect(says(row).word).toBe("Model too weak");
    const words = "It was first tested with the customs duty alone, 40% to 5%. The model then said +42%, and that was judged “Too weak”.";
    expect(wasTested(row)).toBe(words);
    // The weights were corrected as well, and that can move what happened more than the tax.
    const before = like("EGY-2002", { happened: Math.log(10.1), corrected: { ...row.corrected!, was: { ...row.corrected!.was, happened: Math.log(4) } } });
    expect(wasTested(before)).toBe(`${words} By the weights of that day, imports rose to 4.0 times as much. With the corrected ones they rose to 10.1 times as much.`);
  });
  it("says so when too few of the program's changes are left for a score", () => {
    const left = (n: number) => ({
      rows: [like("made-up-raised"), like("MAR-2004"), ...Array.from({ length: n }, () => like("TUN-2002"))],
      fits: { ...card.fits, record: n < 3 ? null : card.fits.record },
    });
    expect(tooFew(left(2))).toBe("Only 2 of the changes that a program picked are left, and fewer than three get no score of their own.");
    expect(tooFew(left(1))).toBe("Only 1 of the changes that a program picked is left, and fewer than three get no score of their own.");
    expect(tooFew(left(3))).toBe("");
    expect(tooFew(left(0))).toBe("");
  });
  it("asks before it answers, and says that the tests are weak whatever they show", () => {
    expect(QUESTION).toMatch(/\?$/);
    expect(WEAK).toContain("They can’t show that it is right.");
  });
});

describe("the words for a row", () => {
  it("has one word, what it means, and nothing to score for a ban", () => {
    expect(Object.values(ROWS).map(says)).toEqual([
      { word: "Can’t tell", because: "The change was no bigger than normal ups and downs." },
      { word: "In range", because: "What happened is inside the model’s range." },
      { word: "Model too weak", because: "Trade moved more than the model said." },
      { word: "Model too strong", because: "Trade moved less than the model said." },
      { word: "Wrong way", because: "Trade moved in the other direction." },
    ]);
    const ban = like("made-up-ban");
    expect(says(ban).word).toBe("Not scored");
    expect([said(ban), range(ban), miss(ban)]).toEqual(["−100%", "none", "not scored"]);
    expect(enforced(ban)).toEqual({ word: UNCLEAR, because: "That is no bigger than normal ups and downs." });
    // Both can be past the edge of the drawing, so the words say which one goes further.
    expect(enforced(like("made-up-ban", { happened: 0.9, normal: 0.6, clear: true }))).toEqual({ word: "Imports rose", because: "That is more than normal ups and downs, which go up to +82%." });
    // Not the same number twice: Indonesia's -76.99% is more than -76.89%.
    expect(enforced(like("made-up-ban", { happened: -1.4692, normal: 1.4649, clear: true }))).toEqual({ word: "Imports fell", because: "That is only just more than normal ups and downs." });
    expect(enforced(like("made-up-ban", { happened: -3.5, normal: 2.2, clear: true }))).toEqual({ word: "Imports fell", because: "That is more than normal ups and downs, which go down to −89%." });
    expect(says(ROWS.unclear!).word).toBe(UNCLEAR);
  });
  it("never says more than the numbers do", () => {
    // Whatever the numbers are, the reason has to be true of them.
    for (const model of [-1.2, -0.2, 0.2, 1.2]) {
      for (const happened of [-2, -0.7, -0.2, 0, 0.2, 0.7, 2]) {
        for (const normal of [0.1, 0.5, 1.5]) {
          const [low, high] = [model - 0.15, model + 0.15];
          const row = like("made-up-raised", { model, low, high, happened, normal, clear: Math.abs(happened) > normal, inRange: happened >= low && happened <= high });
          const { word } = says(row);
          if (word === "Can’t tell") expect(Math.abs(happened)).toBeLessThanOrEqual(normal);
          if (word === "In range") expect(row.inRange).toBe(true);
          if (word === "Model too weak") expect(Math.abs(happened)).toBeGreaterThan(Math.abs(model));
          if (word === "Model too strong") expect(Math.abs(happened)).toBeLessThanOrEqual(Math.abs(model));
          if (word === "Wrong way") expect(happened * model).toBeLessThan(0);
        }
      }
    }
  });
  it("names the policy by its numbers", () => {
    expect(policy({ title: "Tariff cut, 25% to 15%" })).toBe("25% to 15%");
    expect(policy({ title: "East Africa's $0.40 a kilo dropped" })).toBe("East Africa’s $0.40 a kilo dropped");
  });
  it("gives the model's number, its range and how far off it was", () => {
    const row = ROWS.good!;
    expect([said(row), range(row), miss(row)]).toEqual(["−61%", "−78% to −39%", "1.2"]);
    expect(Number.parseFloat(miss(row))).toBeCloseTo(Math.exp(Math.abs(-0.8 - -0.95)), 1);
    expect(missed(row)).toBe("1.2 (45% of before, not 39%)");
    expect(missed(like("made-up-cut", { happened: Math.log(10.08), model: Math.log(1.222) }))).toBe("8.2 (1,008% of before, not 122%)");
    expect(drawn(row)).toBe("The model said −61%, with a range from −78% to −39%. What happened: −55%. Normal ups and downs: up to 1.6 times, up or down.");
    expect(drawn(like("made-up-ban"))).toBe("What happened: −30%. Normal ups and downs: up to 1.8 times, up or down.");
  });
  it("shows how what happened was worked out", () => {
    const row = like("made-up-per-kilo", { raw: Math.log(0.5), happened: Math.log(0.4) });
    // Half as much, when the middle one of the others imported 25% more: 0.5 / 1.25 = 0.4.
    expect(compared(row, "Tunisia")).toBe(
      "On average, Tunisia imported 50% less in 2010 to 2012 than in 2006 to 2008. The middle one of 14 similar countries imported 25% more over the same years. Compared with that, Tunisia’s imports fell by 60%.",
    );
    expect(compared(like("eac-2016-rwanda-kept"), "Rwanda")).toBe(
      "On average, 99% less stayed in Rwanda in 2017 to 2019 than in 2013 to 2015. The middle one of 28 similar countries imported 4% more over the same years. Compared with that, what stayed in Rwanda fell by 99%.",
    );
    expect(compared(like("made-up-small-region"), "Sri Lanka")).toContain("The middle one of 109 countries around the world imported");
    expect([others(row), others(like("made-up-small-region"))]).toEqual(["14 similar countries", "109 countries around the world"]);
  });
  it("names the countries that a shared policy was not tested on", () => {
    const [short, shared] = card.notScored as [Scorecard["notScored"][number], Scorecard["notScored"][number]];
    expect(untested(shared, card.rows)).toEqual(["TGO"]);
    expect(untested(short, card.rows)).toEqual(["NGA"]);
  });
  it("gives months, not days that a source may not have", () => expect(month("2022-04-01")).toBe("April 2022"));
});

describe("a test whose weights the country's own customs dispute", () => {
  const [angola, algeria] = [{ country: "AGO", year: 2020, inRange: true }, { country: "DZA", year: 2002, inRange: false }];
  const names = (id: string) => ({ AGO: "Angola", DZA: "Algeria", KEN: "Kenya" })[id] ?? id;
  const own = (happened: number, inRange: boolean, ...years: [number, number, number][]) => ({ years: years.map(([year, here, own]) => ({ year, here, own })), happened, inRange });
  /** A model that said 14% less, with a range from 19% to 9% less, for a place where trade often moves by up to twice as much. */
  const model = { model: -0.15, low: -0.21, high: -0.09, normal: Math.log(2), clear: false };
  it("says what they weighed, what then happened, and whether the result changes", () => {
    const row = (happened: number, inRange = false, was: Partial<Row> = {}) =>
      ownCustoms(like("made-up-cut", { ...angola, ...model, happened: -0.1, ...was, own: own(happened, inRange, [2018, 82_811, 188_923], [2022, 196_047, 93_139]) }), "Angola");
    const start = "Angola’s own customs weighed 188,923 tonnes in 2018, not 82,811, and 93,139 tonnes in 2022, not 196,047. With those numbers, its imports";
    // Far enough for a verdict, not far enough for one, and still in range.
    expect(row(Math.log(0.45))).toBe(`${start} fell by 55% next to similar countries, and the test would be judged “Too weak”. So this result depends on whose weights are right.`);
    expect(row(Math.log(0.6))).toBe(`${start} fell by 40% next to similar countries, which is outside the model’s range. So this result depends on whose weights are right.`);
    expect(row(-0.16, true)).toBe(`${start} fell by 15% next to similar countries, which is inside the model’s range too.`);
    const algeria = { ...model, model: 0.2, low: 0.1, high: 0.32, happened: Math.log(10), clear: true, inRange: false };
    expect(ownCustoms(like("made-up-raised", { ...algeria, own: own(Math.log(14.1), false, [2004, 7957, 18_737]) }), "Algeria")).toBe(
      "Algeria’s own customs weighed 18,737 tonnes in 2004, not 7,957. With that number, its imports rose to 14.1 times as much next to similar countries, which is outside the model’s range too.",
    );
    expect(ownCustoms(like("made-up-cut"), "Kenya")).toBeUndefined();
  });
  it("says it beside the number in range too, if the result would change", () => {
    const row = (part: Partial<Row>, happened: number, inRange: boolean) => like("made-up-cut", { ...model, ...part, own: own(happened, inRange, [2022, 2, 1]) });
    const out = row({ ...angola, happened: -0.1 }, Math.log(0.45), false);
    const into = row({ ...algeria, happened: -0.4 }, -0.1, true);
    const same = row({ ...algeria, happened: -0.4 }, -0.5, false);
    expect(dependsOnWeights([out, same], names)).toBe("By the weights of its own customs, Angola 2020 would be outside and judged “Too weak”.");
    expect(dependsOnWeights([out, into], names)).toBe("By the weights of their own customs, Angola 2020 would be outside and judged “Too weak”, and Algeria 2002 would be inside.");
    expect(dependsOnWeights([same], names)).toBe("");
  });
});

describe("the scores together", () => {
  const fit = (part: Partial<Fit>, share = 0.41): Fit => ({ ...card.fits.all!, luck: { low: -1.5, high: 2, share }, ...part });
  it("counts a score below the line against the model", () => {
    expect(overall(fit({ skill: -0.2 }))).toBe(
      "The scores count against the model. Its skill is lower than 95% of models that were exactly right would get. Luck alone gives a slope at least this high 41% of the time.",
    );
    expect(overall(fit({ skill: -0.2, slope: -1, inRange: 0 }))).toContain("Its skill, slope and number in range are lower than 95% of models");
  });
  it("claims little when luck does as well, and not much more when it doesn't", () => {
    expect(overall(fit({}))).toBe(
      "The scores say little. All three are where a model that was exactly right could land, but luck alone gives a slope at least this high 41% of the time.",
    );
    expect(overall(fit({}, 0.004))).toBe(
      "The scores don’t show that the model is right. All three are where a model that was exactly right could land, and luck alone gives a slope at least this high less than 1% of the time.",
    );
  });
  it("does not make a score above the line sound like praise", () => {
    expect(overall(fit({ skill: 0.9 }))).toBe(
      "The scores don’t show that the model is right. Even of models that were exactly right, fewer than 1 in 20 would get a skill this high. So either luck helped, or trade reacts more than the model says. Luck alone gives a slope at least this high 41% of the time.",
    );
    expect(overall(fit({ skill: 0.9, slope: 99 }))).toContain("fewer than 1 in 20 would get a skill and slope this high.");
    expect(overall(fit({ inRange: 99 }))).toContain("fewer than 1 in 20 would get a number in range this high. That took luck.");
  });
  it("does not let a higher skill after a correction pass for a better model", () => {
    const sets = (...skills: number[]) => skills.map((skill) => ({ name: "", judged: 1, fit: fit({ skill }) }));
    expect(sameModel(sets(0.05, 0.05, 0.2))).toBe(
      "The model, its numbers and the rules stayed as they were, so a higher skill comes from other data and other tests, and not from a better model.",
    );
    expect(sameModel(sets(0.05, 0.02))).toBe("The model, its numbers and the rules stayed as they were.");
  });
  it("says how far off it was next to guessing nothing", () => {
    expect(misses(fit({ modelMiss: Math.log(1.35), nothingMiss: Math.log(1.4) }))).toBe(
      "On average the model was off by a factor of 1.35, and guessing every time that nothing happens is off by 1.40.",
    );
  });
  it("writes scores with a real minus sign", () => expect([0.074, -0.271, -0.001, 1].map(two)).toEqual(["0.07", "−0.27", "0.00", "1.00"]));
});

describe("the forecast", () => {
  it("says what, when, how it will be checked, and how small it is", () => {
    expect(forecast(madeUp, "Kenya")).toEqual({
      expects: "The model expects Kenya to buy 11% less in 2027 to 2029 than in 2023 to 2025, compared with similar countries. Its range runs from −18% to −6%.",
      made: "This was written down on December 31, 2026, before anyone could know, and it won’t be changed.",
      checked: "The trade records for 2027 to 2029 come first. Then it will be checked by the same rules as the tests above.",
      small:
        "Nine in ten similar countries moved by up to 2.5 times, up or down, over as many years when their tariffs stayed the same. That is more than the model expects here, so one country can’t settle much either way.",
    });
    expect(forecast({ ...madeUp, normal: 0.05 }, "Kenya").small).toContain("The model expects more than that here.");
  });
});

describe("the lines of “Was it the tariff?”", () => {
  const { years, me, others, starts } = linesOf(ROWS.good!, atlas, records);
  it("shows two years on each side of the ones compared", () => {
    expect([years[0], years.at(-1)]).toEqual([2004, 2014]);
    expect(linesOf(like("TUN-2002", { year: 1998, baseYears: [1995, 1996, 1997], windowYears: [1998, 1999, 2000] }), atlas, records).years[0]).toBe(1995);
    expect(linesOf(ROWS.unclear!, atlas, records).years.at(-1)).toBe(2023); // 2024 is not final
  });
  it("measures every country against its own average before the change", () => {
    expect(others.map((l) => l.id)).toEqual(ROWS.good!.controls);
    for (const line of [me, ...others]) expect(average([2006, 2007, 2008].map((y) => Math.exp(line.changes[years.indexOf(y)]!)))).toBeCloseTo(1);
    const tonnes = (y: number) => yearly.usedInTonnes.TUN![yearly.years.indexOf(y)]!;
    expect(Math.exp(me.changes[years.indexOf(2011)]!)).toBeCloseTo(tonnes(2011) / average([2006, 2007, 2008].map(tonnes)));
  });
  it("starts in January, or else during the year before the first full one", () => {
    expect(ROWS.good!.first).toBe(2010);
    expect(starts).toBe(2009); // a year's point is its middle
    expect(linesOf(like("TUN-2002"), atlas, records).starts).toBe(2001.5);
  });
  it("counts what stayed in Rwanda from its own records, to their end, and nothing from years the world's records leave out", () => {
    const kept = linesOf(like("eac-2016-rwanda-kept"), atlas, records);
    expect(kept.years.at(-1)).toBe(2024);
    expect(kept.me.changes.at(-1)).toBeCloseTo(Math.log(0.01)); // more went out than came in
    expect(kept.me.below).toEqual(kept.years.filter((y) => stayedIn(records, y) < 0)); // and those years say so instead of "−99%"
    expect(kept.me.below).toEqual([2019, 2024]);
    expect([...kept.others, linesOf(ROWS.good!, atlas, records).me].some((l) => l.below)).toBe(false);
    expect(kept.others.every((l) => l.changes.at(-1) === undefined)).toBe(true); // world trade records for 2024 are not final
    const at = (year: number) => kept.me.changes[kept.years.indexOf(year)]!;
    const stayed = (y: number) => stayedIn(records, y);
    expect(stayed(2017)).toBeCloseTo(18024.4 - 17399.8);
    expect(Math.exp(at(2017))).toBeCloseTo(stayed(2017) / average([2013, 2014, 2015].map(stayed)));
    expect(stayed(2019)).toBeLessThan(0);
    expect(at(2019)).toBeCloseTo(Math.log(0.01));
    const later = linesOf(like("eac-2016-rwanda", { windowYears: [2020, 2021, 2022] }), atlas, records);
    expect([later.years.at(-1), later.me.changes.at(-1)]).toEqual([2023, undefined]);
  });
});

describe("the middle one of the similar countries", () => {
  it.runIf(existsSync("public/data/scorecard.json"))("is the one the scores were made with", () => {
    for (const row of read<Scorecard>("public/data/scorecard.json").rows) expect(middleOfOthers(row, yearly), row.id).toBeCloseTo(row.raw - row.happened, 3);
  });
  it("can leave one out", () => {
    const row = like("eac-2016-rwanda-kept", { controls: ["KEN", "UGA", "TZA"] });
    const [a, b, c] = row.controls.map((id) => middleOfOthers(row, yearly, row.controls.filter((x) => x !== id)));
    const sorted = [a!, b!, c!].sort((x, y) => x - y);
    expect(middleOfOthers(row, yearly)).toBe(sorted[1]);
    expect(middleOfOthers(row, yearly, ["KEN"])).toBeCloseTo((b! + c!) / 2);
  });
});

describe("a year in which more went out than came in", () => {
  const after = (...stayed: number[]) => stayed.map((t, n) => ({ year: 2017 + n, stayed: t }));
  it.each([
    // 50 and 30 are 40 on average, which is 60% less than 100.
    [after(50, 30, -20), "In 2019, 20 tonnes more went out than came in, by these records. Without that year, what stayed fell by 60%."],
    [after(-20, 30, -10), "In 2017, 20 tonnes more went out than came in, by these records. In 2019, 10 tonnes more went out than came in, by these records. Without those years, what stayed fell by 70%."],
    [after(-20), "In 2017, 20 tonnes more went out than came in, by these records."],
    [after(50, 30, 0), ""],
  ])("%j", (years, words) => expect(moreOut(years, 100)).toBe(words));
});

describe("the Rwanda story", () => {
  const steps = storyOf(records, yearly, card.rows);
  it("says that 2015 was a peak, and what the fall is against the year before", () => {
    expect(steps.find((s) => s.id === "half")!.note).toBe(
      "2015 was the highest year in these records. Against 2014, imports in 2017 were 20% lower. " +
        "The countries that shipped clothes there wrote down no such peak, and far less in all: 8,032 tonnes, 5% more than in 2014. Rwanda has 66% more.",
    );
    const came = yearsOf(records).map((y) => y.came);
    expect(Math.max(...came)).toBe(came[yearsOf(records).findIndex((y) => y.year === 2015)]);
  });
  it("says that the fall of what stayed rests on a year below zero, and what it is without that year", () => {
    expect(steps.find((s) => s.id === "counts")!.note).toBe("In 2019, 2,350 tonnes more went out than came in, by these records. Without that year, what stayed fell by 94%.");
  });
  it("says exactly this", () => {
    expect(steps.map((s) => s.text)).toEqual([
      "In 2015 Rwanda brought in 37,384 tonnes of used clothes, about 3 kilos for every person.",
      "On July 1, 2016 it raised the tariff to $2.50 a kilo, on clothes that cost about 84 cents a kilo. Before, it was 35% or $0.20 a kilo, whichever was higher.",
      "Imports fell that very month, from 5,673 tonnes in June to 1,547 in July.",
      "In 2017 it brought in 18,024 tonnes, about half as much as in 2015.",
      "But 17,400 tonnes went out again, 11 times as much as in 2015. Of that, 89% went to DR Congo. Goods that only pass through don’t pay the tariff.",
      "So on paper almost nothing stayed: 625 tonnes, against 35,801 in 2015. That is what the records say. Some bales were smuggled back from DR Congo, and nobody knows how many.",
      "Did the trade fall by 27% or by 99%? It depends on what you count. Imports were 27% lower in 2017 to 2019 than in 2013 to 2015. What stayed in Rwanda was 99% lower.",
      "It was meant to be a plan for all of East Africa. The US threatened to end the countries’ duty-free access, and Kenya, Uganda and Tanzania went back to 35%. Rwanda didn’t.",
      "The fall did not last. In 2022 and 2023, 12,900 tonnes a year stayed, about half as much as before the tariff. In 2024 more went out than came in.",
      // The scores in these three are made up.
      "Was it the tariff, or would it have happened anyway? Compare 28 other African countries, which made no big change to theirs. What stayed in Rwanda fell by 99%. The middle one of those countries imported 4% more.",
      "For a tariff like this, the model says that trade falls by 55%, with a range from 36% to 73%.",
      "Take other years, and the answer changes. In 2020 to 2022, what stayed was 69% lower than before the tariff, and that is inside the model’s range.",
    ]);
    expect(steps.filter((s) => s.id !== "month").map((s) => s.so).filter(Boolean)).toEqual([
      "That is what Rwanda wrote down. DR Congo’s own reports have 579 tonnes coming from Rwanda that year.",
      "Customs’ own count of used clothes cleared into the country fell from 28,900 tonnes to 700. By that count the higher tariff brought in less money: about $1.8 million in 2017, against about $9.3 million in 2015. In 2021, where the count ends, it was about $9.0 million.",
      "In July 2018 the US suspended duty-free entry for clothes made in Rwanda, about $1.5 million of trade in 2017. Rwanda still has its tariff.",
      "Over all 8 full years so far, 2017 to 2024, what stayed was 84% lower than before.",
      "Trade also goes up and down by itself. Nine in ten of those countries ended within 2.5 times of the middle one, up or down. What happened in Rwanda is far more than that, which points to the tariff.",
      "So “Model too weak” depends on which three years you take. The scorecard takes 2017 to 2019, the first three full years after the change, as it does for every country. That rule was fixed before the model was run.",
    ]);
  });
  it("has Rwanda's months right, and says what they show", () => {
    const months = monthsOf(records);
    expect([months[0], months.at(-1)].map((m) => [m!.year, m!.month])).toEqual([[2014, 1], [2017, 12]]);
    // The months were fetched apart from the years, so this checks both.
    for (const [n, year] of records.years.entries()) {
      const of = months.filter((m) => m.year === year);
      if (!of.length) continue;
      expect(of).toHaveLength(12);
      for (const [mine, yearly] of [["came", records.imports], ["out", records.exports]] as const) {
        expect(Math.abs(of.reduce((sum, m) => sum + m[mine], 0) - yearly[n]!), `${mine} in ${year}`).toBeLessThan(1);
      }
    }
    const step = steps.find((s) => s.id === "month")!;
    expect(step.so).toBe("In the twelve months from July, 19,187 tonnes came in, 60% less than in the twelve before.");
    expect(step.note).toBe("Those twelve were a peak: 4,010 tonnes a month, against 1,876 in 2014. Traders may have hurried to bring clothes in under the old tariff: in November 2015 Rwanda’s cabinet had already asked for a plan to end the trade.");
    expect(step.picture).toBe("Picture: what came in each month drops in July 2016. What went out again climbs from 131 tonnes in June to 1,043 in December.");
    const july = months.findIndex((m) => m.year === 2016 && m.month === 7);
    const came = months.map((m) => m.came);
    expect(Math.max(...came)).toBe(came[july - 1]); // the last month of the old tariff was the highest
    // "Imports fell": one month later was above the lowest of the twelve before.
    expect(came.slice(july).filter((x) => x > Math.min(...came.slice(july - 12, july)))).toHaveLength(1);
  });
  it("rests on numbers that bear out its words", () => {
    const at = (year: number) => yearsOf(records).find((y) => y.year === year)!;
    const [in2015, in2017] = [at(2015), at(2017)];
    expect(in2017.came / in2015.came).toBeGreaterThan(0.46); // "about half"
    expect(in2017.came / in2015.came).toBeLessThan(0.54);
    expect(in2017.stayed / in2017.came).toBeLessThan(0.05); // "almost nothing"
    expect(in2015.came - in2015.out).toBeCloseTo(in2015.stayed);
    expect(yearsOf(records).at(-1)!.year).toBe(2024);
    expect(Math.max(...records.imports)).toBe(in2015.came); // the longest bale
    const again = average(AGAIN.map((y) => at(y).stayed)) / average(BEFORE.map((y) => at(y).stayed));
    expect(again).toBeGreaterThan(0.46); // "about half as much as before"
    expect(again).toBeLessThan(0.54);
    expect(at(2024).stayed).toBeLessThan(0); // "more went out than came in"
  });
  it("answers its own question first", () => {
    expect(shortAnswer(records)).toBe(
      "On paper, yes, for five years. From 2017 to 2019, 99% less stayed in the country than before, and 80% less in 2020 and 2021. But most of what still came in was sent on to DR Congo, and nobody knows how much was smuggled back. In 2022 and 2023 about half as much as before was staying again, and in 2024 nothing was.",
    );
    const stayed = (y: number) => yearsOf(records).find((x) => x.year === y)!.stayed;
    const part = (y: number) => stayed(y) / average(BEFORE.map(stayed));
    expect([2017, 2018, 2019, 2020, 2021, 2024].filter((y) => part(y) > 0.3)).toEqual([]);
    expect([2022, 2023].filter((y) => part(y) < 0.4)).toEqual([]);
  });
  it("says at once whose records these are, and what others have", () => {
    expect(whoseRecords(records)).toBe(
      "These are Rwanda’s own records. The globe’s are a little different, and leave out most of what went on to DR Congo. On a map by the United Nations’ trade body, imports fell by only 13% from 2015 to 2017, and here by 52%.",
    );
  });
  it("shows every year to the last, the ones below zero too", () => {
    expect(steps.find((s) => s.id === "since")!.picture).toBe(
      "Picture: what stayed in each year. 2015: 35,801 tonnes. 2017: 625 tonnes. 2022: 13,968 tonnes. 2023: 11,822 tonnes. 2024: −3,546 tonnes.",
    );
  });
  it("says who the similar countries are, and what they say without DR Congo", () => {
    expect(steps.find((s) => s.id === "similar")!.note).toMatch(
      /^Each gray line is one of those countries, and the black one is what stayed in Rwanda, all against their own average in 2013 to 2015\. The countries are those south of the Sahara .+ DR Congo is one, .+ Without it the middle one imported \d+% (more|less)\.$/,
    );
  });
  it("has a sentence for every picture, and sources for what the records don't say", () => {
    expect(steps[0]!.picture).toBe("Picture: in 2015, 37,384 tonnes came in, 1,583 went out again and 35,801 stayed.");
    expect(steps.find((s) => s.id === "counts")!.picture).toBe("Picture: what came in over three years, −27%, and what stayed, −99%.");
    const duty = steps.find((s) => s.id === "duty")!;
    expect(duty.picture).toBe("Picture: on a kilo that cost $0.84, the tariff was about $0.29 until June 2016, and $2.50 from July.");
    expect(duty.text).toContain("about 84 cents a kilo. Before, it was 35% or $0.20 a kilo, whichever was higher."); // 35% of 84 cents is 29
    for (const s of steps) expect(s.picture).toMatch(/^Picture: .+\.$/);
    for (const id of ["2015", "duty", "month", "out", "stayed", "us", "since"]) expect(steps.find((s) => s.id === id)!.sources!.length).toBeGreaterThan(0);
    for (const s of steps) for (const source of s.sources ?? []) expect(source.url).toMatch(/^https:\/\//);
  });
  it("leaves out the last three steps while there are no scores", () => {
    expect(storyOf(records, yearly, []).map((s) => s.id)).toEqual(["2015", "duty", "month", "half", "out", "stayed", "counts", "us", "since"]);
  });
  it("uses the scorecard's own words for the model", () => {
    const [kept, imports] = [like("eac-2016-rwanda-kept"), like("eac-2016-rwanda")];
    expect(steps.find((s) => s.id === "model")!.verdicts).toEqual([{ of: "What stayed in the country", ...says(kept) }, { of: "Imports", ...says(imports) }]);
  });
  it("says why its two numbers for imports differ", () => {
    // 27% less is 0.73 as much, and next to others that had 4% more that is 0.73 / 1.04 = 0.70.
    expect(steps.find((s) => s.id === "model")!.note).toBe(
      "Here, what happened is measured against the similar countries. So imports fell by 30%, not 27%. Rwanda’s figures were known before the model’s numbers were set, so this is not a test of the model.",
    );
    expect(steps.find((s) => s.id === "counts")!.text).toContain("Imports were 27% lower");
    expect(storyOf(records, yearly, [like("eac-2016-rwanda-kept")]).at(-2)!.note).toMatch(/^Rwanda’s figures were known/);
  });
  it("draws three years as one bale, and a year below zero only together with the others", () => {
    const { shown } = steps.find((s) => s.id === "counts")!;
    if (shown.kind !== "counts") throw new Error("another picture");
    const [came, stayed] = shown.counted;
    const all = (parts: { tonnes: number }[]) => parts.reduce((sum, p) => sum + p.tonnes, 0);
    expect(came!.before.map((p) => p.name)).toEqual(["2013", "2014", "2015"]);
    expect(all(came!.after) / all(came!.before)).toBeCloseTo(Math.exp(came!.change)); // the percentage is the picture
    expect(stayed!.after.map((p) => p.name)).toEqual(["2017 to 2019"]);
    expect(all(stayed!.after) / 3).toBeCloseTo(average(AFTER.map((y) => stayedIn(records, y))));
  });
  it("says that the answer depends on the years, or that it doesn't", () => {
    const last = (part: Partial<Row>) => storyOf(records, yearly, [like("eac-2016-rwanda-kept", part)]).at(-1)!;
    const fell = changeFrom(average(BEFORE.map((y) => stayedIn(records, y))), average(LATER.map((y) => stayedIn(records, y))));
    const outside = last({ low: fell + 0.1, high: fell + 0.5, inRange: false });
    expect(outside.text).toBe("The next three years say the same. In 2020 to 2022, what stayed was 69% lower than before the tariff, and that is outside the model’s range too.");
    expect(outside.so).toBe("The scorecard takes 2017 to 2019, the first three full years after the change, as it does for every country. That rule was fixed before the model was run.");
    expect(last({ low: fell + 0.1, high: fell + 0.5, inRange: true }).text).toMatch(/^Take other years, and the answer changes\. .+ outside the model’s range\.$/);
    // The band is as far below the average before as the model says.
    const { shown } = last({ low: Math.log(0.25), high: Math.log(0.5) });
    const before = average(BEFORE.map((y) => stayedIn(records, y)));
    if (shown.kind !== "range") throw new Error("another picture");
    expect([shown.model.least, shown.model.most].map((x) => x / before)).toEqual([expect.closeTo(0.25), expect.closeTo(0.5)]);
    expect(shown.model.words).toBe("50% to 75% less than in 2013 to 2015");
    expect(shown.spans.map((s) => s.words)).toEqual(["99% less", "69% less"]);
  });
  it("does not blame the tariff when it can't tell", () => {
    const { text, so } = storyOf(records, yearly, [like("eac-2016-rwanda-kept", { clear: false })])[9]!;
    expect(so).toContain("What happened in Rwanda is no more than that, so this can’t tell.");
    expect(text + so).not.toContain("points to the tariff");
  });
  it("says what is not known, what others found, and why the globe has other numbers", () => {
    expect(unknowns(records).map((u) => u.text)).toEqual([
      "How much was smuggled back. From March to May 2017, 80 tonnes of smuggled clothes were found, and from July to December 230 tonnes coming from DR Congo and Uganda were seized. In January 2025 the police caught 35 bales coming in from DR Congo. " +
        "If one bale in ten that went there in 2017 came back, 2,167 tonnes stayed that year, and not 625.",
      "Whether every bale that was written down for DR Congo got there. DR Congo’s own reports never have more than 5% of them: 579 tonnes in 2017, where Rwanda has 15,427. " +
        "They may name the country that a bale first came from, or miss what crosses that border. But goods that only pass through pay no tariff, so a bale that stayed behind saved its owner $2.50 a kilo.",
      "Why 2015 stands out. Rwanda’s imports rose 66% that year, and what other countries say they shipped there rose 5%. Traders may have filled up from stores in Kenya or Tanzania, because East Africa’s leaders had discussed a ban in February 2015. Or too much was written down.",
      "Why the countries that shipped the clothes list so few. For 2013 to 2015 they have 23,464 tonnes in all, where Rwanda has 80,985. For 2017 to 2019 they have 18,055, and Rwanda 59,049. " +
        "China is the largest supplier in Rwanda’s records for 2017, and its own list has nothing for Rwanda that year. A seller may name the port where a bale left the ship, in Kenya or Tanzania. " +
        "Between those years Rwanda’s imports fell by 27%, and what the sellers list by 23%, or by 37% without China.",
      "How much already went to DR Congo before 2016 without being recorded. If it was a lot, less stayed in Rwanda before the tariff than these records say, and the real fall was smaller.",
      "Why customs cleared 28,900 tonnes in 2015, when by the trade reports 35,801 stayed. Bale found no source that explains the difference.",
      "Why about 14,000 tonnes stayed in 2022, under the same tariff. And in 2024 exports were 3,546 tonnes higher than imports. Bale found no source that explains either.",
    ]);
    for (const { sources } of FOUND) expect(sources!.length).toBeGreaterThan(0);
    // What the one about new clothes says, from what Rwanda reported to the UN.
    const found = FOUND.find((f) => f.text.includes("New clothes from abroad"))!.text;
    const all = new Map(readFileSync("data/rwanda-all-new-clothes.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(",").map(Number)).map(([y, ...cells]) => [y, cells as [number, number, number]]));
    const near = (x: number, to: number) => (Math.round(x / to) * to).toLocaleString("en-US");
    const [tonnes, money] = [[2015, 2017, 2019].map((y) => near(all.get(y)![1], 100)), [2015, 2017, 2019].map((y) => `$${near(all.get(y)![0] / 1000, 1)} million`)];
    expect(found).toContain(`About ${tonnes[0]} tonnes of them came in in 2015, ${tonnes[1]} in 2017 and ${tonnes[2]} in 2019, by a count that the United Nations partly estimated.`);
    expect(found).toContain(`new clothes first fell from ${money[0]} to ${money[1]}, and were at ${money[2]} in 2019.`);
    for (const y of [2015, 2017, 2019]) expect(all.get(y)![2] / all.get(y)![1], String(y)).toBeGreaterThan(0.25);
    const stayed = (y: number) => yearsOf(records).find((x) => x.year === y)!.stayed;
    expect(found).toContain(`about ${near(stayed(2015) - stayed(2017), 1000)} fewer tonnes stayed in 2017 than in 2015`);
    const [globe, theirs] = whyOwn(records, yearly);
    expect(globe!.text).toBe(
      "The numbers on this page are what Rwanda itself reported to the United Nations. The globe uses world trade records, which leave much of this out. " +
        "For 2017 they have 1,742 tonnes going out, and Rwanda has 17,400. For 2023 they have 8,820 coming in, and Rwanda has 32,172.",
    );
    expect(theirs!.text).toBe(
      "The United Nations’ trade body adjusts odd figures in its own map of this trade, and there the tariff did much less. It has 17,686 tonnes coming in for 2015 and 15,328 for 2017, which is 13% less. By Rwanda’s reports it was 52% less. " +
        "What the sellers say they shipped is lower still, 8,032 tonnes and 5,654, which is 30% less. " +
        "So the answer depends on whose records you take. We take Rwanda’s, because its customs cleared 28,900 tonnes into the country in 2015, more than that map has coming in. But that count comes from the same office as the reports, so it is no second witness.",
    );
    expect(theirs!.sources!.map((s) => s.url)).toContain("https://unctad-ted.github.io/SHC-trade-visualization/data/weight/bilateral_history.json");
  });
});

describe("the method page's figures", () => {
  const file = (name: string) => readFileSync(`data/${name}`, "utf8");
  it("weigh each year's share by its dollars", () => {
    expect(repaired("year,value_kusd,share_of_value_replaced\n1995,100,0.2\n1996,300,0.04\n")).toBe("8%"); // (20 + 12) / 400
    expect(repaired(file("cleaning-report.csv"))).toMatch(/^\d+%$/);
  });
  it("give the main estimate with its interval, and a real minus sign", () => {
    const csv = "tariff,method,epsilon,low,high,countries\nlater,logs,9,9,9,9\ntoday,poisson,9,9,9,9\ntoday,logs,0.534,-1.158,2.213,106";
    expect(estimated(csv)).toBe("The tariffs and imports of 106 countries from 1996 to 2023 give 0.53, but anything from −1.16 to 2.21 would fit them too (the 95% confidence interval).");
    expect(estimated(file("epsilon.csv"))).toMatch(/^The tariffs and imports of \d+ countries from 1996 to 2023 give −?\d\.\d\d, but anything from −?\d+\.\d\d to −?\d+\.\d\d would fit/);
  });
  it("repeat the scorecard's answer, and say how small the changes are that it tests", () => {
    const two = [like("made-up-raised", { model: Math.log(0.96) }), like("made-up-raised", { model: Math.log(1.2) }), like("made-up-ban"), like("eac-2016-rwanda-kept")];
    expect(tested(two)).toBe(`${answer(two)} The tests are weak: by the model these changes move trade by 4% to 20%, and trade often moves more than that for other reasons.`);
    const out = like("made-up-raised", { takenOut: { why: "It never happened.", sources: [] } });
    expect(tested([...two, out])).toBe(`Later, 1 of the 3 tests was taken out, because better sources showed that the change was not what the list said. ${tested(two)}`);
    expect(tested()).toBe("The tests are weak: a tariff should move trade a little, and trade often moves more than that for other reasons.");
  });
  it("give a total that the rule for weights doesn't catch, and how many totals are far from a country's own", () => {
    expect(notCaught(yearly)).toBe("Angola bought 196,047 tonnes in 2022 by these records, and 93,139 by its own customs.");
    const [a, b] = [{ id: "AAA" }, { id: "BBB", unreported: [2002] }] as unknown as Country[];
    const none = [0, 0, 0];
    const madeUp = {
      years: [2001, 2002, 2003],
      // Large enough in dollars or in tonnes: A bought in all three years, B in one of the two that it reported. Only B shipped.
      usedInValue: { AAA: [2000, 10, 3000], BBB: [5000, 5000, 10] }, usedInTonnes: { AAA: [1, 1000, 1], BBB: [1, 1, 1] },
      usedOutValue: { AAA: none, BBB: [1000, 0, 0] }, usedOutTonnes: { AAA: none, BBB: none },
      own: { usedIn: { AAA: { 2002: { value: 1 } } }, usedOut: { BBB: { 2001: { value: 1 } } } },
    };
    expect(apart({ countries: [a!, b!], yearly: madeUp as unknown as Yearly })).toBe("40% of the yearly totals of 1,000 tonnes or $1 million and more");
    // A report that came too late is one to compare with.
    expect(apart({ countries: [a!, { ...b!, late: [2002] }], yearly: madeUp as unknown as Yearly })).toBe("33% of the yearly totals of 1,000 tonnes or $1 million and more");
    expect(apart(atlas)).toMatch(/^\d\d% of the yearly totals/);
    expect(cameLate({ countries: [{ ...a!, late: [2001, 2003] }, { ...b!, late: [2002] }] })).toMatch(/^3 of those reports have come since\. /);
    expect(cameLate(atlas)).toMatch(/^31 of /);
  });
  it("give the largest total that may be a mistake", () => {
    expect(largestOdd(atlas)).toBe("The largest is what Angola bought in 2014: 481,044 tonnes, against 134,413 the year before and 122,998 the year after.");
  });
  it("say how much is not on the seller's own list, without the year that is not final", () => {
    const madeUp = { years: [2021, 2022, 2023, 2024], unlisted: { seller: [0.21, 0.304, 0.24, 0.9], buyer: [0.1, 0.12, 0.09, 0.9], silent: [0.02, 0.08, 0.06, 0.9] } };
    expect(offTheList(madeUp, "seller")).toBe("24% of the dollars in 2023, and for 21% to 30% in every year since 2021");
    expect(offTheList(madeUp, "buyer")).toBe("9% of the dollars in 2023, and for 9% to 12% in every year since 2021");
    expect(offTheList(madeUp, "silent")).toBe("6% of the dollars in 2023, and for 2% to 8% in every year since 2021");
    for (const who of ["seller", "buyer", "silent"] as const) expect(offTheList(yearly, who)).toMatch(/^\d\d?% of the dollars in 2023, and for \d\d?% to \d\d% in every year since 1995$/);
  });
  it("say how far UNCTAD's map is from this site, from both sets of tonnes", () => {
    const flat = (tonnes: number) => [2020, 2021, 2022, 2023, 2024].map((year) => (year > 2020 && year < 2024 ? tonnes : 9e9));
    // Twice as much as the map for Pakistan, half as much for Uganda, the same for Kenya, five times as much for Nigeria.
    const [pak, uga, ken, nga] = [2 * 503_032, 45_184 / 2, 180_054, 5 * 13_222] as [number, number, number, number];
    const madeUp = { years: [2020, 2021, 2022, 2023, 2024], usedInTonnes: { PAK: flat(pak), UGA: flat(uga), KEN: flat(ken), NGA: flat(nga), CHN: flat(4_775_198 - pak - uga - ken - nga + 477_520) } };
    expect(nextToUnctad(madeUp as unknown as Yearly)).toBe(
      "For 2021 to 2023 Bale has 10% more tonnes than that map for the whole world, 2.0 times as much for Pakistan, 50% less for Uganda, about as much for Kenya and 5.0 times as much for Nigeria.",
    );
    expect(nextToUnctad(yearly)).toMatch(/^For 2021 to 2023 Bale has \d+% more tonnes than that map for the whole world, .+ for Pakistan, .+ for Uganda, .+ for Kenya and 5\.8 times as much for Nigeria\.$/);
  });
});

/** Everything the pages say about a card. */
function everything(card: Scorecard): string[] {
  const { rows, notScored, fits } = card;
  const names = (id: string) => atlas.byId.get(id)!.name;
  return [
    QUESTION, WEAK, ...Object.values(MEANS), ...Object.values(since(card)), answer(rows), byLuck(rows), shortAnswer(records), whoseRecords(records), nextToUnctad(yearly), largestOdd(atlas), tested(rows), tested(),
    ...rows.flatMap((r) => [policy(r), curl(r.caution), said(r), range(r), miss(r), drawn(r), others(r), compared(r, curl(names(r.country))), ...Object.values(says(r)), ...Object.values(enforced(r)), ...(r.takenOut ? [wasJudged(r)] : [])]),
    ...corrections(card).map((c) => c.name),
    ...notScored.flatMap((e) => [curl(e.title), curl(e.why), month(e.effective), list(untested(e, rows).map(names))]),
    ...Object.values(fits).flatMap((f) => (f ? [overall(f), misses(f), two(f.skill), two(f.slope)] : [])),
    ...storyOf(records, yearly, rows).flatMap((s) => [s.text, s.so ?? "", s.note ?? "", s.picture, ...(s.verdicts ?? []).flatMap((v) => Object.values(v))]),
    ...[...unknowns(records), ...FOUND, ...whyOwn(records, yearly)].map((u) => u.text),
    ...Object.values(forecast(madeUp, "Kenya")),
  ];
}
const REAL = "public/data/scorecard.json";
it("gives the right reason for leaving out Argentina's end of its ban, from the years before it", () => {
  const { notScored } = read<Scorecard>(REAL);
  expect(notScored.find((e) => e.id === "argentina-2022")!.why).toBe("Under 500 tonnes a year before it, between 12 and 33. Imports grew large only in 2025, after the data end.");
  const before = [2019, 2020, 2021].map((year) => yearly.usedInTonnes.ARG![yearly.years.indexOf(year)]!);
  expect([Math.min(...before), Math.max(...before)].map(Math.round)).toEqual([12, 33]);
  expect(Math.max(...yearly.usedInTonnes.ARG!.slice(yearly.years.indexOf(2022)))).toBeLessThan(500);
});
describe.each([["the made-up scores", "tests/fixtures/scorecard-made-up.json"], ...(existsSync(REAL) ? [["the real scores", REAL]] : [])])("the words for %s", (_, file) => {
  it("are plain, and have a number wherever one belongs", () => {
    for (const text of everything(read<Scorecard>(file!))) {
      expect(text).not.toMatch(/NaN|undefined|null|Infinity|\d-\d|—|·|'|donated|\p{Extended_Pictographic}/u);
      expect(text).not.toMatch(/ {2}|\.\./);
    }
  });
});
