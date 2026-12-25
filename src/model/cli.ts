// The model from the command line.
import { parseArgs } from "node:util";
import { LAB_YEARS } from "./base.ts";
import { drawRanges, MIDDLE } from "./draws.ts";
import { countries, labDuties, loadBase, rwanda } from "./node.ts";
import { dutyOnRecord, exceptions, halfReport, noReport, sentOnFromRwanda } from "./notes.ts";
import { outcomeOf } from "./outcome.ts";
import { describe, encode, inSentence, validate } from "./scenario.ts";
import { policyFor, solve } from "./solve.ts";
import type { Change, Duty, Outcome, Pair, PresentDuty, Range, Ranges, Scenario } from "./types.ts";

const HELP = `npm run sim -- --country KEN --duty 50%

  --country KEN,UGA    who changes its policy
  --duty 50%           or 2.5/kg, or "35%|0.4/kg" for whichever is higher, or "35%+0.4/kg" for both
  --ban                instead of a duty
  --from USA,GBR       only on clothes from these countries. Without it, a duty leaves trade deals alone;
                       "--from all" ends them
  --now 35%            the duty today, written the same way, if the one on record is not the one you want
  --years 2021-2023    the years to start from. For any others, give the duty of the time with --now
  --json               everything, for another program to read`;

const DUTY = /^(?:(?<percent>[\d.]+)%)?(?<joint>[|+])?(?:(?<perKg>[\d.]+)\/kg)?$/;

function readDuty(text: string): Duty {
  const { percent, joint, perKg } = DUTY.exec(text)?.groups ?? {};
  const parts = [percent, perKg].filter((part) => part !== undefined).length;
  if (parts !== (joint ? 2 : 1)) throw new Error(`"${text}" is not a duty. Write 50%, 2.5/kg or "35%|0.4/kg".`);
  return { percent: Number(percent ?? 0) / 100, perKg: Number(perKg ?? 0), rule: joint === "|" ? "max" : "sum" };
}

type Partners = Extract<Change, { kind: "duty" }>["exporters"];

const readCountries = (text: string) => [...new Set(text.trim().toUpperCase().split(/\s*,\s*/))];

function readYears(text: string): number[] {
  const [, first, last] = (/^(\d{4})-(\d{4})$/.exec(text.trim()) ?? []).map(Number) as [number, number, number];
  if (!(first >= 1995 && last <= 2024 && first <= last)) throw new Error("Years go from 1995 to 2024, as 2021-2023.");
  return Array.from({ length: last - first + 1 }, (_, n) => first + n);
}

// ---- The tables ---------------------------------------------------------------------------------

const nameOf = (id: string) => countries.find((c) => c.id === id)?.name ?? id;
const whole = (x: number) => (Math.round(x) || 0).toLocaleString("en-US"); // "|| 0" turns -0 into 0
const ratio = (x: number) => x.toFixed(3);
const signed = (x: number, text: string) => (x > 0 && /[1-9]/.test(text) ? `+${text}` : text);
const percentChange = ({ before, after }: Pair) => {
  if (before === 0) return "";
  const change = 100 * (after / before - 1);
  return signed(change, `${Math.abs(change) < 0.05 ? "0.0" : change.toFixed(1)}%`);
};

/** Lines the columns up: words to the left, numbers to the right. */
function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, k) => Math.max(...rows.map((row) => row[k]!.length)));
  const line = (row: string[]) => row.map((cell, k) => (k ? cell.padStart(widths[k]!) : cell.padEnd(widths[k]!)));
  return rows.map((row) => line(row).join("   ").trimEnd()).join("\n");
}

/** What a reader should know before trusting an answer about one country. */
function warnings(id: string, years: number[]): string[] {
  const dont = id === "RWA" ? sentOnFromRwanda(rwanda, years) : undefined;
  const place = countries.find((c) => c.id === id);
  const silent = noReport(inSentence(nameOf(id)), place?.unreported, years, "buys", place?.late) ?? halfReport(inSentence(nameOf(id)), place?.gaps?.buys, years);
  return [...(dont ? [`Don't trust the answer for ${nameOf(id)}. ${dont}`] : []), ...(silent ? [silent] : [])];
}

/** What happens to one country, and to those who sell to it. */
function countryTables(id: string, outcome: Outcome, ranges: Ranges): string {
  const now = outcome.importers.find((c) => c.id === id);
  const range = ranges.importers.find((c) => c.id === id);
  if (!now || !range) return `${nameOf(id)} imported no used clothes in these years.`;
  const row = (label: string, pair: Pair, { low, high }: Range, show = whole) => [
    label, show(pair.before), show(pair.after), show(low), show(high), percentChange(pair),
  ];
  const suppliers = outcome.routes.filter((r) => r.to === id).sort((a, b) => b.tonnes.before - a.tonnes.before);
  return [
    table([
      [nameOf(id), "before", "after", "low", "high", "change"],
      row("Imports, tonnes", now.tonnes, range.tonnes),
      row("Imports, thousand US$", now.value, range.value),
      row("Duty collected, thousand US$", now.revenue, range.revenue),
      row("Price paid at the border", { before: 1, after: now.borderPrice }, range.borderPrice, ratio),
      row("Price in the shops", { before: 1, after: now.shopPrice }, range.shopPrice, ratio),
      row("Buyers' gain, thousand US$", { before: 0, after: now.buyers }, range.buyers),
      row("New clothes bought instead, tonnes", { before: 0, after: now.newClothes }, range.newClothes),
    ]),
    table([
      [`Largest suppliers of ${nameOf(id)}, tonnes`, "before", "after", "change"],
      ...suppliers
        .slice(0, 6)
        .map((r) => [nameOf(r.from), whole(r.tonnes.before), whole(r.tonnes.after), percentChange(r.tonnes)]),
    ]),
  ].join("\n\n");
}

/** Where the clothes go that the countries in `importers` no longer buy. What the world loses is never shipped. */
function worldTable(importers: string[], outcome: Outcome): string {
  const row = (label: string, list: { tonnes: Pair }[]) => {
    const sum = (when: keyof Pair) => list.reduce((total, c) => total + c.tonnes[when], 0);
    const pair = { before: sum("before"), after: sum("after") };
    const difference = pair.after - pair.before;
    return [label, whole(pair.before), whole(pair.after), signed(difference, whole(difference)), percentChange(pair)];
  };
  const moved = ({ tonnes }: { tonnes: Pair }) => Math.abs(tonnes.after - tonnes.before);
  const others = outcome.importers.filter((c) => !importers.includes(c.id)).sort((a, b) => moved(b) - moved(a));
  return table([
    ["Where the clothes go instead, tonnes", "before", "after", "difference", "change"],
    ...others.slice(0, 10).map((c) => row(nameOf(c.id), [c])),
    row("All other countries", others.slice(10)),
    row(importers.map(nameOf).join(", "), outcome.importers.filter((c) => importers.includes(c.id))),
    row("World", outcome.importers),
  ]);
}

// ---- The run ------------------------------------------------------------------------------------

function main(): void {
  const { values } = parseArgs({
    options: {
      country: { type: "string" },
      duty: { type: "string" },
      ban: { type: "boolean" },
      from: { type: "string" },
      now: { type: "string" },
      years: { type: "string" },
      json: { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return console.log(HELP);
  if (!values.country || (values.duty === undefined) === !values.ban) {
    throw new Error(`Name a country, and either a duty or a ban.\n\n${HELP}`);
  }
  const importers = readCountries(values.country);
  const years = values.years === undefined ? LAB_YEARS : readYears(values.years);
  const today = values.now === undefined ? undefined : readDuty(values.now);
  const present: Record<string, PresentDuty> = {
    // The duties on record are those of the lab's years. They count when somebody writes those years out, too.
    ...(years.join() === LAB_YEARS.join() && labDuties),
    ...(today && Object.fromEntries(importers.map((id) => [id, today]))),
  };
  const named = values.from === undefined || values.from === "all" ? "all" : readCountries(values.from);
  const withDeals = values.from === undefined && importers.some((id) => present[id]?.deals);
  const exporters: Partners = values.duty !== undefined && withDeals ? "general" : named;
  const scenario: Scenario = {
    changes: [
      values.duty === undefined
        ? { kind: "ban", importers, exporters: named }
        : { kind: "duty", importers, exporters, duty: readDuty(values.duty) },
    ],
  };
  const base = loadBase(years, present);
  validate(scenario, base.ids);
  // A slip in today's duty gives absurd results and no error, so it must pass the same test as the new one.
  if (today) validate({ changes: [{ kind: "duty", importers, exporters: "all", duty: today }] }, base.ids);

  const policy = policyFor(base, scenario);
  const outcome = outcomeOf(base, policy, solve(base, policy, MIDDLE), MIDDLE);
  const ranges = drawRanges(base, policy);
  const notes = [
    describe(scenario, nameOf),
    ...exceptions(base, scenario),
    `Starting from the yearly average of ${years[0]} to ${years.at(-1)}.`,
    ...importers.map((id) => dutyOnRecord(present[id], importers.length > 1 ? ` in ${nameOf(id)}` : "")),
    ...importers.flatMap((id) => warnings(id, years)),
  ];
  if (values.json) {
    return console.log(JSON.stringify({ code: encode(scenario), years, params: MIDDLE, notes, outcome, ranges }));
  }
  console.log(
    [
      notes.join("\n"),
      ...importers.map((id) => countryTables(id, outcome, ranges)),
      worldTable(importers, outcome),
      `Low and high hold 90% of ${ranges.draws} runs, each with other values for the model's uncertain numbers.`,
    ].join("\n\n"),
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
