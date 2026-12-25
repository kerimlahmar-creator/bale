// The scorecard's shape, shared by scripts/score.ts, which makes it, and the page and document that show it.

export type Source = { title: string; url: string };

/** Changes are ln(new tonnes / base tonnes), so 0 is no change and -0.69 is half. */
export type Row = {
  id: string;
  /** "known" was found in laws and news, "record" by rule in the tariff database. */
  set: "known" | "record";
  title: string;
  country: string;
  year: number;
  /** The first full year with the policy. */
  first: number;
  until?: number;
  caution: string;
  /** Where the rates and the date come from. */
  sources: Source[];
  /** True when its trade figures had been seen before the model's numbers were set. It is in no score. */
  seen: boolean;
  /** True for a row that counts imports minus exports from the country's own records. */
  kept: boolean;
  /** A ban is shown but not scored: the model says all trade stops, which only tests how well it is enforced. */
  ban: boolean;
  /** Why it was taken out of the scores after they were first seen: src/model/events/taken-out.json. */
  takenOut?: { why: string; sources: Source[] };
  /** Why its rates were put right after that, and what the test had been with the first ones: src/model/events/corrected.json. */
  corrected?: { why: string; was: Pick<Row, "title" | "model" | "low" | "high" | "inRange"> & { happened?: number } };
  /**
   * What the tariff brings in, for a country whose customs count what they clear: what the model says, and by that count,
   * from the last year before to the first full ones after, and to the `later` ones that it goes on for. Changes too.
   */
  collected?: { model: number; low: number; high: number; happened: number; later: { years: number[]; happened: number } };
  /**
   * Years of the test in which the country's own customs weighed less than half of the tonnes `here`, or more than twice as
   * many, and what happened if theirs are right. Only for tests that count, to read them by: no score uses it.
   */
  own?: { years: { year: number; here: number; own: number }[]; happened: number; inRange: boolean };
  /**
   * New clothes bought instead, in tonnes a year: the side sum in section 8 of docs/MODEL.md, and how much more its customs
   * counted, in the four kinds of clothes that Rwanda's trade ministry lists and in `all` kinds by what it told the UN.
   */
  newClothes?: { model: number; happened: number; all: number };
  model: number;
  low: number;
  high: number;
  /** Compared with similar countries over the same years. */
  happened: number;
  /** The same for the first full year alone. */
  firstYear: number;
  /** The country's own change, before similar countries are taken off. */
  raw: number;
  /** Nine in ten similar countries moved less than this. */
  normal: number;
  clear: boolean;
  inRange: boolean;
  controls: string[];
  /** True when the region had fewer than five similar countries, so the whole world was used. */
  wholeWorld: boolean;
  baseTonnes: number;
  baseYears: number[];
  windowYears: number[];
};

type Between = { low: number; high: number };

export type Fit = {
  tests: number;
  inRange: number;
  /** Tests where the model was closer than guessing that nothing would happen. */
  closer: number;
  /** Average misses, in logs. */
  modelMiss: number;
  nothingMiss: number;
  skill: number;
  slope: number;
  /** The middle 90% of slopes that luck alone gives, and the share of them at least as large as the real one. */
  luck: Between & { share: number };
  /** The middle 90% of what a model that is exactly right would score, given how trade moves for other reasons. */
  perfect: Record<"skill" | "slope" | "inRange", Between>;
};

/**
 * Whether a row counts. Rwanda's figures had been seen, a ban only tests how well it is enforced, and a change that was taken
 * out had not happened the way it was tested.
 */
export const isScored = (row: Pick<Row, "ban" | "seen" | "takenOut">): boolean => !row.ban && !row.seen && !row.takenOut;

/** The scores before a correction. They stay beside the new ones, so that anyone can see what the correction did. */
export type Earlier = { what: "first" | "weights"; fits: Scorecard["fits"]; verdicts: Partial<Record<Verdict, number>> };

export type Scorecard = {
  /** The commit that fixed the tests and the model's numbers. */
  rules: string;
  rows: Row[];
  /** Events without a row, and events that have one for only some of their countries, with the reason. */
  notScored: { id: string; title: string; countries: string[]; effective: string; why: string; sources: Source[] }[];
  fits: Record<"all" | "known" | "record", Fit | null>;
  /** Oldest first. Missing when nothing has been corrected. */
  earlier?: Earlier[];
  /**
   * Decisions about import taxes that were near a rule (src/model/events/close-calls.json), and two more scores: with those that
   * went out put back, and without those that stayed.
   */
  closeCalls?: { calls: { id: string; why: string }[]; back: Judged | null; without: Judged | null };
  /** The same tests by the same rules, counted in dollars. A check that was added after the scores: docs/MODEL.md, section 11. */
  dollars?: Judged & { rows: Counted[] };
  /** Points 5 and 6 of section 10.4 with one draw of luck for each policy, and not for each country. Added after the scores too. */
  onePerPolicy?: { policies: number; skill: Between; share: number };
};
/** What a row's word rests on, when something else than tonnes is counted. */
export type Counted = Pick<Row, "id" | "model" | "low" | "high" | "happened" | "normal" | "clear" | "inRange">;
/** A set of scores, with how many of its tests could be judged at all. */
export type Judged = { fit: Fit; judged: number };

/**
 * public/data/forecast.json: what the model expects of a change that has just happened, written down before anyone can
 * know. The changes are ln(new tonnes / base tonnes), as in the rows above.
 */
export type Forecast = {
  /** The day it was made, as 2026-12-22, and the commit that fixed the model's numbers. */
  made: string;
  rules: string;
  title: string;
  /** What changed, in a sentence. */
  about: string;
  country: string;
  /** The day the policy started. */
  since: string;
  baseYears: number[];
  windowYears: number[];
  model: number;
  low: number;
  high: number;
  /** Nine in ten similar countries usually move less than this over as many years. */
  normal: number;
  sources: Source[];
};

export type Verdict = "In range" | "Too weak" | "Too strong" | "Wrong way" | "Can't tell";

/**
 * One word for a row, by the rule in docs/MODEL.md section 10.4. It was fixed before any score was seen, so that
 * nobody chooses the words.
 */
export function verdict(row: Pick<Row, "model" | "happened" | "normal" | "clear" | "inRange">): Verdict {
  const gap = Math.abs(row.happened - row.model);
  if (!row.clear && (row.inRange || gap <= row.normal)) return "Can't tell";
  if (row.inRange) return "In range";
  if (row.happened * row.model < 0) return "Wrong way";
  return Math.abs(row.happened) > Math.abs(row.model) ? "Too weak" : "Too strong";
}
