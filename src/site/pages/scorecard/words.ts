// Every sentence on the scorecard, written by rule from the scores: docs/MODEL.md section 10, and
// docs/research/design-references.md part 1.9. The question, the answer, the word for each row and what the scores say
// together are as they were before the real scores were opened, so a good result, a bad one and an unclear one get the
// words they would have got anyway. Added since: MEANS, byLuck, enforced, moreOut, tooFew, atFirst, inDollars, and what
// the corrections need. Rewritten since: what overall says of a score above the line, when the corrected skill had come out
// there (it said less about luck before). And on December 24, answer says that trade moved no more than usual, where it said
// that a change was "too small to judge", and overall says first what it comes to, and how rare a score above the line is.
import { isScored, verdict, type Fit, type Forecast, type Judged, type Row, type Scorecard, type Verdict } from "../../../data/scorecard.ts";
import { against, change, changeFrom, moved, ofBefore, span, times } from "../../changes.ts";
import { amount, bare, share } from "../../numbers.ts";
import { whose } from "../../places.ts";
import { average } from "./lines.ts";

/** The data files have straight apostrophes, and in some places British spelling. */
export const curl = (text: string): string => text.replaceAll("'", "’").replace(/icence/g, "icense");
/** "one, two and three". */
export const list = (parts: string[]): string => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? ""));

export const QUESTION = "Does the model get real policy changes right?";
export const WEAK =
  "These tests are weak, and that was known before they were run. They can show that the model is badly wrong. They can’t show that it is right.";

/** What the marks stand for. Said once, at the top, so that no row has to. */
export const MEANS = {
  happened: "The change in tonnes next to similar countries, which have no big tariff change of their own on record and are nearly always in the same region.",
  normal:
    "How far nine in ten of those countries moved. “Can’t\u00A0tell” means that a change was no bigger than this. Where it runs past the edge, it ends in small arrows.",
};

const SAID: [Verdict, string][] = [
  ["In range", "in range"],
  ["Too weak", "too weak"],
  ["Too strong", "too strong"],
  ["Wrong way", "wrong about the direction"],
];
export { isScored };
/** Some of them were big moves. They just say nothing, because trade moves that much anyway. */
export const USUAL = "trade moved no more than it often does by itself";
/** The answer to the question: first what the tests can't tell, then what they can. "In range" is named even at none. */
export function answer(rows: Row[]): string {
  const words = rows.filter(isScored).map(verdict);
  const count = (word: Verdict) => words.filter((w) => w === word).length;
  const all = words.length;
  const unclear = count("Can't tell");
  const judged = all - unclear;
  if (!all) return "None of the changes could be scored.";
  if (!judged) return `These tests can’t tell. ${all === 1 ? "After the only change" : `After all ${all} changes`}, ${USUAL}.`;

  const start = unclear ? `After ${unclear} of ${all} changes, ${USUAL}, so ${unclear === 1 ? "it" : "they"} can’t be judged. ` : "";
  if (judged === 1) return `${start}For the ${start ? "other" : "only"} one, the model was ${SAID.find(([word]) => count(word))![1]}.`;
  const which = start ? `Of the other ${judged}` : `Of ${all} changes`;
  if (count("In range") === judged) return `${start}${which}, the model was in range for all ${judged}.`;
  const parts = SAID.flatMap(([word, as]) => (count(word) || word === "In range" ? [`${as} for ${count(word) || "none"}`] : []));
  return `${start}${which}, the model was ${list(parts)}.`;
}

/** One change in ten gets past normal ups and downs by itself: docs/MODEL.md, section 10.3. With few tests that is no help. */
export function byLuck(rows: Row[]): string {
  const scored = rows.filter(isScored);
  const clear = scored.filter((r) => r.clear).length;
  if (scored.length < 10) return "";
  return `By luck alone, about ${Math.round(scored.length / 10)} of ${scored.length} changes would be bigger than normal ups and downs, and ${clear || "none"} ${clear === 1 ? "was" : "were"}.`;
}

/** What the first run said, and what became of it, so that nobody takes the tests that are left for all there were. */
export function atFirst({ rows, earlier }: Pick<Scorecard, "rows" | "earlier">): string {
  const { fits, verdicts } = earlier?.find(({ what }) => what === "first") ?? {};
  const out = rows.filter((r) => r.takenOut);
  if (!fits?.all || !verdicts || !out.length) return "";
  const judged = fits.all.tests - (verdicts["Can't tell"] ?? 0);
  const right = verdicts["In range"] ?? 0;
  const model = !judged ? "" : ` Of those, ${judged} could be judged, and the model was ${right ? `in range for ${right === judged ? "all" : right} of them` : `wrong about ${judged === 1 ? "it" : judged === 2 ? "both" : "all of them"}`}.`;
  const lost = out.filter((r) => verdict(r) !== "Can't tell").length;
  return `The first run had ${fits.all.tests} tests.${model} The next day, better sources took ${out.length === 1 ? "1 test" : `${out.length} tests`} out${lost ? `, ${lost} of those ${judged} among them` : ""}.`;
}

/** The same in short, for the top of the page, where nobody knows yet what a test is. The rest is further down. */
export function since(card: Pick<Scorecard, "rows" | "earlier" | "dollars">): { first: string; dollars: string } {
  const first = card.earlier?.find(({ what }) => what === "first")?.fits.all?.tests;
  const out = card.rows.filter((r) => r.takenOut).length;
  const [all, others] = [card.rows.filter(isScored).length, otherWords(card).length];
  return {
    first: first && out ? `The first run had ${first} tests, and better sources took ${out} of them out.` : "",
    dollars: others ? `In dollars instead of tonnes, ${others} of the ${all} answers would be ${others > 1 ? "different ones" : "a different one"}.` : "",
  };
}

type Named = (id: string) => string;
/** The rows that get another word when the same rules count dollars: docs/MODEL.md, section 11. */
const otherWords = ({ rows, dollars }: Pick<Scorecard, "rows" | "dollars">) =>
  (dollars?.rows ?? []).flatMap((there) => {
    const here = rows.find((r) => r.id === there.id)!;
    return verdict(here) === verdict(there) ? [] : [{ here, there }];
  });
/** After the answer in docs/SCORECARD.md: what would be another answer in dollars. */
export function sameInDollars(card: Pick<Scorecard, "rows" | "dollars">, names: Named): string {
  const each = otherWords(card)
    .map(({ here, there }) => ({ name: `${names(here.country)} ${here.year}`, word: verdict(there) }))
    .sort((a, b) => Number(b.word === "Can't tell") - Number(a.word === "Can't tell"))
    .map(({ name, word }) => (word === "Can't tell" ? `${name} can’t be judged` : `the model was ${SAID.find(([w]) => w === word)![1]} for ${name}`));
  return each.length ? `That counts tonnes. In dollars, ${each.length > 1 ? `${each.slice(0, -1).join(", ")}, and ${each.at(-1)}` : each[0]}.` : "";
}
/** Rows of one policy are fewer tests than they look, and that makes the line that stands for a perfect model longer. */
export function perPolicy({ fits: { all }, onePerPolicy: one }: Pick<Scorecard, "fits" | "onePerPolicy">): string {
  if (!all || !one || one.policies >= all.tests) return "";
  const { low, high } = one.skill;
  const outside = (x: { low: number; high: number }) => all.skill > x.high || all.skill < x.low;
  const so = outside(one.skill) ? `and ${two(all.skill)} is still outside that` : `so ${two(all.skill)} ${outside(all.perfect.skill) ? "no longer stands" : "doesn’t stand"} out`;
  return (
    `That counts every row as a test of its own. But the ${all.tests} rows are only ${one.policies} policies, and countries under one policy may share their luck. Counted that way, ` +
    `a model that was exactly right would get a skill of ${two(low)} to ${two(high)}, ${so}. Luck alone would do as well ${share(one.share)} of the time.`
  );
}
/** Further down: every row that changes, with its numbers, and the skill. */
export function inDollars(card: Pick<Scorecard, "rows" | "fits" | "dollars">, names: Named): string {
  const { fits, dollars } = card;
  if (!fits.all || !dollars) return "";
  const changed = otherWords(card).map(({ here, there }) => {
    const word = verdict(there);
    const name = `${names(here.country)} ${here.year}`;
    const moves = `imports ${moved(there.happened)}`;
    return word === "Can't tell"
      ? `${name} becomes “${UNCLEAR}”: ${moves}, and normal ups and downs go up to ${times(there.normal)}.`
      : `${name} becomes “${word}”: the model said ${change(there.model)}, and ${moves}.`;
  });
  return [
    `The tests count tonnes, and weights are recorded less well than dollars. By the same rules in dollars, the skill is ${two(dollars.fit.skill)} and not ${two(fits.all.skill)}.`,
    ...(changed.length ? changed : ["Every change gets the same word."]),
    "This check was added after the scores had been seen.",
  ].join(" ");
}

/** Said more quietly than the other words, because it says nothing about the model. */
export const UNCLEAR = "Can’t tell";
/** "Too weak" alone can sound as if the tariff was. */
const SHORT: Record<Verdict, string> = { "Can't tell": UNCLEAR, "In range": "In range", "Too weak": "Model too weak", "Too strong": "Model too strong", "Wrong way": "Wrong way" };
const BECAUSE: Record<Verdict, string> = {
  "Can't tell": "The change was no bigger than normal ups and downs.",
  "In range": "What happened is inside the model’s range.",
  "Too weak": "Trade moved more than the model said.",
  "Too strong": "Trade moved less than the model said.",
  "Wrong way": "Trade moved in the other direction.",
};
/** One word for a row, and what it means. The Rwanda page uses the same two, so the pages can never disagree. */
export function says(row: Row): { word: string; because: string } {
  if (row.ban) return { word: "Not scored", because: "The model says a ban stops all trade. This shows how well it was enforced." };
  if (row.takenOut) return { word: "Taken out", because: curl(row.takenOut.why) };
  return { word: SHORT[verdict(row)], because: BECAUSE[verdict(row)] };
}

/**
 * For a ban, which gets no such word: whether trade moved by more than it does anyway, and which way. Both can be past the
 * edge of the drawing, so the words say how far normal ups and downs go.
 */
export function enforced(row: Row): { word: string; because: string } {
  if (!row.clear) return { word: UNCLEAR, because: "That is no bigger than normal ups and downs." };
  const [word, way, edge] = row.happened < 0 ? ["Imports fell", "down", change(-row.normal)] : ["Imports rose", "up", change(row.normal)];
  // Indonesia: 76.99% against 76.89%. The same number twice would look like a mistake.
  return { word, because: edge === change(row.happened) ? "That is only just more than normal ups and downs." : `That is more than normal ups and downs, which go ${way} to ${edge}.` };
}

/** "10% to 20%". The numbers say by themselves whether a tariff was raised or cut. */
export const policy = ({ title }: Pick<Row, "title">): string =>
  curl(title.replace(/^Tariff (raised|cut), /, "").replace(/^Import taxes (raised|cut), /, "All import taxes, "));
/** What a row counts, where that needs saying: Rwanda has two. */
export const counts = (row: Pick<Row, "kept" | "seen">): string | undefined => (row.kept ? "What stayed in the country" : row.seen ? "Imports" : undefined);

/** What the model said, as a label. A ban is down as 1% in the file, because zero has no logarithm. */
export const said = (row: Row): string => (row.ban ? "−100%" : change(row.model));
export const range = (row: Row): string => (row.ban ? "none" : `${change(row.low)} to ${change(row.high)}`);
/** The factor between what it said and what happened, whichever is larger. 1.0 is exactly right. */
export const miss = (row: Row): string => (row.ban ? "not scored" : Math.exp(Math.abs(row.happened - row.model)).toFixed(1));
/** The same with where it comes from, because 36.9 is hard to see in "−63%" and "−99%". */
export const missed = (row: Row): string => `${miss(row)} (${ofBefore(row.happened)} of before, not ${ofBefore(row.model)})`;

/** The drawing of a row, for people who can't see it. What the model says of a ban is not drawn. */
export const drawn = (row: Row): string =>
  `${row.ban ? "" : `The model said ${said(row)}, with a range from ${range(row)}. `}What happened: ${change(row.happened)}. Normal ups and downs: up to ${times(row.normal)}, up or down.`;

/** Who a row is compared with. Some regions have too few similar countries, and then it is the whole world. */
export const others = (row: Pick<Row, "controls" | "wholeWorld">): string => `${row.controls.length} ${row.wholeWorld ? "countries around the world" : "similar countries"}`;

/** How "what happened" was worked out: the country's own change, then the others', then the one against the other. */
export function compared(row: Row, name: string): string {
  const [before, after] = [span(row.baseYears), span(row.windowYears)];
  const own = against(row.raw);
  // What happened is the country's own change less the middle one of the others, so that one is what is left over.
  const middle = against(row.raw - row.happened).much;
  return [
    row.kept
      ? `On average, ${own.much} stayed in ${name} in ${after} ${own.than} in ${before}.`
      : `On average, ${name} imported ${own.much} in ${after} ${own.than} in ${before}.`,
    `The middle one of ${others(row)} imported ${middle} over the same years.`,
    `Compared with that, ${row.kept ? `what stayed in ${name}` : `${name}’s imports`} ${moved(row.happened)}.`,
  ].join(" ");
}

/**
 * In some years more is down as going out than as coming in, and such a year pulls the average of what stayed far down.
 * So this names it, and says what is left without it. `before` is the average that the years are compared with.
 */
export function moreOut(after: { year: number; stayed: number }[], before: number): string {
  const [below, rest] = [after.filter((i) => i.stayed < 0), after.filter((i) => i.stayed >= 0)];
  const named = below.map((i) => `In ${i.year}, ${amount(-i.stayed, "tonnes")} more went out than came in, by these records.`);
  if (below.length && rest.length) {
    named.push(`Without ${below.length > 1 ? "those years" : "that year"}, what stayed ${moved(changeFrom(before, average(rest.map((i) => i.stayed))))}.`);
  }
  return named.join(" ");
}

/** With a real minus sign, and never "−0.00". */
/** For the ends of a range that can fall between two whole numbers, or that move by 1 with other draws of luck, as the slope's do. */
export const whole = (x: number): string => two(Math.round(x)).replace(/\.00$/, "");
export function two(x: number): string {
  const digits = Math.abs(x).toFixed(2);
  return `${x < 0 && Number(digits) ? "−" : ""}${digits}`;
}
export type Score = "skill" | "slope" | "inRange";
const SCORES: [Score, string][] = [
  ["skill", "skill"],
  ["slope", "slope"],
  ["inRange", "number in range"],
];
/** What the scores say together. Only a score below the line counts against the model: section 10.4, point 6. */
export function overall(fit: Fit): string {
  const low = SCORES.filter(([score]) => fit[score] < fit.perfect[score].low).map(([, name]) => name);
  const high = SCORES.filter(([score]) => fit[score] > fit.perfect[score].high).map(([, name]) => name);
  const luck = `luck alone gives a slope at least this high ${share(fit.luck.share)} of the time`;
  const rare = fit.luck.share < 0.05;
  if (low.length) {
    return `The scores count against the model. Its ${list(low)} ${low.length > 1 ? "are" : "is"} lower than 95% of models that were exactly right would get. L${luck.slice(1)}.`;
  }
  if (high.length) {
    const why = high.join() === SCORES[2]![1] ? "That took luck." : "So either luck helped, or trade reacts more than the model says.";
    return `The scores don’t show that the model is right. Even of models that were exactly right, fewer than 1 in 20 would get a ${list(high)} this high. ${why} L${luck.slice(1)}.`;
  }
  const start = `The scores ${rare ? "don’t show that the model is right" : "say little"}. All three are where a model that was exactly right could land`;
  return `${start}, ${rare ? "and" : "but"} ${luck}.`;
}
/** The guess that nothing happens is the lowest bar there is. */
export const misses = (fit: Fit): string =>
  `On average the model was off by a factor of ${Math.exp(fit.modelMiss).toFixed(2)}, and guessing every time that nothing happens is off by ${Math.exp(fit.nothingMiss).toFixed(2)}.`;

/** The word for a row by the weights of the country's own customs. Normal ups and downs are other countries', so they stay. */
const byItsOwn = (row: Row): Verdict => verdict({ ...row, ...row.own!, clear: Math.abs(row.own!.happened) > row.normal });
/** What a test says with those weights, where they are far from the ones here. */
export function ownCustoms(row: Row, name: string): string | undefined {
  if (!row.own) return undefined;
  const { years, happened, inRange } = row.own;
  const weighed = years.map(({ year, own, here }) => `${amount(own, "tonnes")} in ${year}, not ${bare(here, "tonnes")}`);
  const start = `${whose(name)} own customs weighed ${weighed.join(", and ")}. With ${years.length > 1 ? "those numbers" : "that number"}, its imports ${moved(happened)} next to similar countries`;
  const word = byItsOwn(row);
  const depends = "this result depends on whose weights are right.";
  if (word !== verdict(row)) return `${start}, and the test would be judged “${curl(word)}”. So ${depends}`;
  const range = `${inRange ? "inside" : "outside"} the model’s range`;
  return inRange === row.inRange ? `${start}, which is ${range} too.` : `${start}, which is ${range}. So ${depends}`;
}
/** Beside the number of tests in range: what those weights would change. */
export function dependsOnWeights(rows: Row[], names: Named): string {
  const found = rows.filter((r) => isScored(r) && r.own).flatMap((r) => {
    const [place, word] = [r.own!.inRange ? "inside" : "outside", byItsOwn(r)];
    const would = [...(r.own!.inRange === r.inRange ? [] : [place]), ...(word === verdict(r) ? [] : [`judged “${curl(word)}”`])];
    return would.length ? [`${names(r.country)} ${r.year} would be ${list(would)}`] : [];
  });
  return found.length ? `By the weights of ${found.length > 1 ? "their" : "its"} own customs, ${found.join(", and ")}.` : "";
}

/** What a change that was taken out had scored, so that nobody has to wonder which way it counted. */
export const wasJudged = (row: Row): string =>
  `The model said ${said(row)} and imports ${moved(row.happened)}, next to similar countries. It had been judged “${curl(verdict(row))}”.`;

/** The same for a change that is still a test, but had its rates put right. */
export function wasTested(row: Row): string {
  const { was } = row.corrected!;
  const { happened: then = row.happened, ...rates } = was;
  const weights = Math.abs(then - row.happened) < 0.1 ? "" : ` By the weights of that day, imports ${moved(then)}. With the corrected ones they ${moved(row.happened)}.`;
  return `It was first tested with the customs duty alone, ${policy(was)}. The model then said ${change(was.model)}, and that was judged “${curl(verdict({ ...row, ...rates }))}”.${weights}`;
}

/** A group of fewer than three gets no score of its own: docs/MODEL.md, section 10.4. */
export function tooFew({ rows, fits }: Pick<Scorecard, "rows" | "fits">): string {
  const left = rows.filter((r) => r.set === "record" && isScored(r)).length;
  return left && !fits.record ? `Only ${left} of the changes that a program picked ${left > 1 ? "are" : "is"} left, and fewer than three get no score of their own.` : "";
}

type Scores = Judged & { name: string };
/** The scores as they were before each correction, oldest first, as they are now, and with every close call decided the other way. */
export function corrections(card: Pick<Scorecard, "rows" | "fits" | "earlier" | "closeCalls">): Scores[] {
  const names = { first: "First scores, December 22, 2026", weights: "Weights corrected" };
  const past = (card.earlier ?? []).flatMap(({ what, fits: { all }, verdicts }) =>
    all ? [{ name: names[what], fit: all, judged: all.tests - (verdicts["Can't tell"] ?? 0) }] : [],
  );
  if (!past.length || !card.fits.all) return [];
  if (!card.rows.some((r) => r.takenOut || r.corrected)) return past;
  const now = { fit: card.fits.all, judged: card.rows.filter((r) => isScored(r) && verdict(r) !== "Can't tell").length };
  const { calls = [], back, without } = card.closeCalls ?? {};
  const near = card.rows.filter((r) => calls.some((c) => c.id === r.id));
  const closest = ({ length }: Row[]) => (length === 1 ? "the closest one" : `the ${length} closest`);
  return [
    ...past,
    { name: "Import taxes corrected", ...now },
    ...(back ? [{ name: `With ${closest(near.filter((r) => r.takenOut))} put back`, ...back }] : []),
    ...(without ? [{ name: `Without ${closest(near.filter((r) => !r.takenOut))} that stayed`, ...without }] : []),
  ];
}

/** Said beside those scores, so that nobody takes a higher skill for a better model. */
export function sameModel(sets: Scores[]): string {
  const rose = sets.length > 1 && Math.max(...sets.slice(1).map((s) => s.fit.skill)) > sets[0]!.fit.skill;
  return `The model, its numbers and the rules stayed as they were${rose ? ", so a higher skill comes from other data and other tests, and not from a better model" : ""}.`;
}

const day = (date: string, how: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00`).toLocaleDateString("en-US", how);
/** "April 2022". Some sources give no day, and then the file has the first of the month. */
export const month = (date: string): string => day(date, { year: "numeric", month: "long" });

/** The countries of an event that have no row. The reason names them where the others have one. */
export const untested = (event: Scorecard["notScored"][number], rows: Row[]): string[] =>
  event.countries.filter((id) => !rows.some((r) => r.country === id && r.year === Number(event.effective.slice(0, 4))));

export function forecast(f: Forecast, name: string): { expects: string; made: string; checked: string; small: string } {
  const [before, after] = [span(f.baseYears), span(f.windowYears)];
  const { much, than } = against(f.model);
  return {
    expects: `The model expects ${name} to buy ${much} in ${after} ${than} in ${before}, compared with similar countries. Its range runs from ${change(f.low)} to ${change(f.high)}.`,
    made: `This was written down on ${day(f.made, { dateStyle: "long" })}, before anyone could know, and it won’t be changed.`,
    checked: `The trade records for ${after} come first. Then it will be checked by the same rules as the tests above.`,
    small: `Nine in ten similar countries moved by up to ${times(f.normal)}, up or down, over as many years when their tariffs stayed the same. ${
      f.normal > Math.abs(f.model) ? "That is more than the model expects here, so one country can’t settle much either way." : "The model expects more than that here."
    }`,
  };
}
