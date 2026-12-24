// Every sentence on the scorecard, written by rule from the scores: docs/MODEL.md section 10, and
// docs/research/design-references.md part 1.9. The question, the answer, the word for each row and what the scores say
// together are as they were before the real scores were opened, so a good result, a bad one and an unclear one get the
// words they would have got anyway. Added since: MEANS, byLuck, enforced, moreOut, tooFew, and what the corrections need.
// What overall says of a score above the line was rewritten when the corrected skill had come out there: it said less
// about luck before.
import { isScored, verdict, type Fit, type Forecast, type Judged, type Row, type Scorecard, type Verdict } from "../../../data/scorecard.ts";
import { against, change, changeFrom, moved, span, times } from "../../changes.ts";
import { amount, share } from "../../numbers.ts";
import { average } from "./lines.ts";

/** The data files have straight apostrophes. */
export const curl = (text: string): string => text.replaceAll("'", "’");
/** "one, two and three". */
export const list = (parts: string[]): string => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : (parts[0] ?? ""));

export const QUESTION = "Does the model get real policy changes right?";
export const WEAK =
  "These tests are weak, and that was known before they were run. They can show that the model is badly wrong. They can’t show that it is right.";

/** What the marks stand for. Said once, at the top, so that no row has to. */
export const MEANS = {
  happened: "The change in tonnes next to similar countries, which had no big change of their own and are nearly always in the same region.",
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
/** The answer to the question: first what the tests can't tell, then what they can. "In range" is named even at none. */
export function answer(rows: Row[]): string {
  const words = rows.filter(isScored).map(verdict);
  const count = (word: Verdict) => words.filter((w) => w === word).length;
  const all = words.length;
  const unclear = count("Can't tell");
  const judged = all - unclear;
  if (!all) return "None of the changes could be scored.";
  if (!judged) return all === 1 ? "The only change was too small to judge." : `These tests can’t tell. All ${all} changes were too small to judge.`;

  const start = unclear ? `${unclear} of ${all} changes ${unclear === 1 ? "was" : "were"} too small to judge. ` : "";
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

/** Said more quietly than the other words, because it says nothing about the model. */
export const UNCLEAR = "Can’t tell";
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
  return { word: curl(verdict(row)), because: BECAUSE[verdict(row)] };
}

/** For a ban, which gets no such word: whether trade moved by more than it does anyway, and which way. */
export const enforced = (row: Row): { word: string; because: string } =>
  row.clear
    ? { word: `Imports ${row.happened < 0 ? "fell" : "rose"}`, because: "That is more than normal ups and downs." }
    : { word: UNCLEAR, because: "That is no bigger than normal ups and downs." };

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
    return `The model’s ${list(low)} ${low.length > 1 ? "are" : "is"} lower than 95% of models that were exactly right would get. That counts against it. L${luck.slice(1)}.`;
  }
  if (high.length) {
    const why = high.join() === SCORES[2]![1] ? "That took luck." : "Either luck helped, or trade reacts more than the model says.";
    return `The model’s ${list(high)} ${high.length > 1 ? "are" : "is"} higher than 95% of models that were exactly right would get. ${why} L${luck.slice(1)}. So this does not show that the model is right.`;
  }
  const start = "All three scores are where a model that was exactly right could land";
  return rare ? `${start}, and ${luck}. That still does not show that it is right.` : `${start}. But ${luck}, so that says little.`;
}
export const misses = (fit: Fit): string =>
  `On average the model was off by a factor of ${Math.exp(fit.modelMiss).toFixed(2)}, and guessing that nothing happens by ${Math.exp(fit.nothingMiss).toFixed(2)}. The model was closer in ${fit.closer} of ${fit.tests} tests.`;

/** What a change that was taken out had scored, so that nobody has to wonder which way it counted. */
export const wasJudged = (row: Row): string =>
  `The model said ${said(row)} and imports ${moved(row.happened)}, next to similar countries. It had been judged “${curl(verdict(row))}”.`;

/** The same for a change that is still a test, but had its rates put right. */
export function wasTested(row: Row): string {
  const { was } = row.corrected!;
  return `It was first tested with the customs duty alone, ${policy(was)}. The model then said ${change(was.model)}, and that was judged “${curl(verdict({ ...row, ...was }))}”.`;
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
