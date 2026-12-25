// A scenario in three other forms: checked, as a short code for a web link, and as a sentence.
import type { Actors, Change, Duty, Scenario } from "./types.ts";

// ---- Checking -----------------------------------------------------------------------------------

/** Throws an error in plain words when the model cannot answer the scenario. `ids` are the countries it knows. */
export function validate({ changes }: Scenario, ids: string[]): void {
  if (changes.length === 0) throw new Error("Nothing is changed yet. Add a duty, a ban or a change in supply.");
  const known = new Set(ids);
  for (const change of changes) {
    if (change.kind !== "today") checkCountries(change.exporters, "exporting", known);
    if (change.kind === "supply") {
      // Written so that "not a number" fails too.
      if (!(change.factor >= 0.01 && change.factor <= 100)) {
        throw new Error("Supply can be 0.01 to 100 times what it is today. To stop a country's exports, ban them.");
      }
      continue;
    }
    checkCountries(change.importers, "importing", known);
    if (change.kind !== "duty") continue;
    const { percent, perKg } = change.duty;
    if (!(percent >= 0 && percent <= 100)) throw new Error("A duty must be a number from 0% to 10,000%.");
    if (!(perKg >= 0 && perKg <= 1000)) throw new Error("A duty per kilo must be a number from $0 to $1,000.");
  }
}

function checkCountries(list: string[] | "all" | "general", side: string, known: Set<string>): void {
  if (list === "all" || list === "general") return;
  if (list.length === 0) throw new Error(`Choose at least one ${side} country.`);
  const unknown = list.find((id) => !known.has(id));
  if (unknown !== undefined) throw new Error(`There is no country with the code "${unknown}" in the trade data.`);
}

/** Whose rules or giving it changes: buyers for a duty or a ban, sellers for an export ban or for supply. */
export function actorsOf({ changes }: Scenario): Actors {
  const named = (kinds: Change["kind"][], pick: (c: Change) => string[]) => [
    ...new Set(changes.filter((c) => kinds.includes(c.kind)).flatMap(pick)),
  ];
  return {
    buyers: named(["duty", "today", "ban"], (c) => ("importers" in c && c.importers !== "all" ? c.importers : [])),
    sellers: named(["exportBan", "supply"], (c) => ("exporters" in c && typeof c.exporters !== "string" ? c.exporters : [])),
  };
}

/** The buyers someone has stopped shipping to, where a scenario names them. */
export const cutOff = (changes: Change[]): string[] => [
  ...new Set(changes.flatMap((c) => (c.kind === "exportBan" && c.importers !== "all" ? c.importers : []))),
];

/** A change of what is shipped, and not of what is let in. */
export const isOfSellers = ({ kind }: Change): boolean => kind === "exportBan" || kind === "supply";

/** Whose gains are added up apart from everybody else's: the actors, and in an answer about sellers also the buyers that it cuts off. */
export function countedApart({ changes }: Scenario): Actors {
  const { buyers, sellers } = actorsOf({ changes });
  return { sellers, buyers: isOfSellers(changes[0]!) ? [...new Set([...buyers, ...cutOff(changes)])] : buyers };
}

// ---- Web links ----------------------------------------------------------------------------------
//
//   KEN.duty.50p-0kg.sum                  Kenya charges 50%
//   KEN-UGA.duty.35p-2.5kg.max.USA-GBR    35% or $2.50 per kg, whichever is higher, on two origins
//   GTM.duty.20p-0kg.sum.general          20% on everyone in Guatemala, but suppliers with a trade deal keep their rate
//   KEN-RWA.today                         Kenya and Rwanda each keep the duties they have today
//   KEN.ban                               Kenya bans imports; KEN.ban.USA only those from the United States
//   USA.exportBan.KEN                     the United States stops selling to Kenya
//   USA.supply.1.2x                       the United States gives away 20% more
//
// Changes are joined with "_". None of these characters needs escaping in a web address.

const LIST = "[A-Z0-9]{3}(?:-[A-Z0-9]{3})*";
const NUMBER = String.raw`\d{1,5}(?:\.\d{1,6})?`;
const DUTY = new RegExp(String.raw`^(${LIST})\.duty\.(${NUMBER})p-(${NUMBER})kg\.(sum|max)(?:\.(general|${LIST}))?$`);
const TODAY = new RegExp(String.raw`^(${LIST})\.today$`);
const BAN = new RegExp(String.raw`^(${LIST})\.(ban|exportBan)(?:\.(${LIST}))?$`);
const SUPPLY = new RegExp(String.raw`^(${LIST})\.supply\.(${NUMBER})x$`);

/** Six decimals: enough for any duty, and never in the form 1e-7. */
const plain = (x: number) => String(Number(x.toFixed(6)));

export function encode({ changes }: Scenario): string {
  const partners = (list: string[] | "all" | "general") =>
    list === "all" ? "" : list === "general" ? ".general" : `.${list.join("-")}`;
  return changes
    .map((c) => {
      switch (c.kind) {
        case "duty": {
          const { percent, perKg, rule } = c.duty;
          return `${c.importers.join("-")}.duty.${plain(percent * 100)}p-${plain(perKg)}kg.${rule}${partners(c.exporters)}`;
        }
        case "today":
          return `${c.importers.join("-")}.today`;
        case "ban":
          return `${c.importers.join("-")}.ban${partners(c.exporters)}`;
        case "exportBan":
          return `${c.exporters.join("-")}.exportBan${partners(c.importers)}`;
        case "supply":
          return `${c.exporters.join("-")}.supply.${plain(c.factor)}x`;
      }
    })
    .join("_");
}

/** Reads a code back. Throws when it is damaged or names something the model does not know. */
export function decode(code: string, ids: string[]): Scenario {
  const changes = code.split("_").map((part): Change => {
    // A country that a hand-made link names twice is still one country.
    const countries = (list: string) => [...new Set(list.split("-"))];
    const partners = (list: string | undefined) => (list ? countries(list) : "all");
    const [, buyers, percent, perKg, rule, origins] = DUTY.exec(part) ?? [];
    if (buyers) {
      // "e-2" and not "/ 100", so that 12.345 comes back as exactly 0.12345.
      const duty = { percent: Number(`${percent}e-2`), perKg: Number(perKg), rule: rule as Duty["rule"] };
      const exporters = origins === "general" ? origins : partners(origins);
      return { kind: "duty", importers: countries(buyers), exporters, duty };
    }
    const [, keepers] = TODAY.exec(part) ?? [];
    if (keepers) return { kind: "today", importers: countries(keepers) };
    const [, who, ban, others] = BAN.exec(part) ?? [];
    if (who && ban === "ban") return { kind: "ban", importers: countries(who), exporters: partners(others) };
    if (who) return { kind: "exportBan", exporters: countries(who), importers: partners(others) };
    const [, givers, factor] = SUPPLY.exec(part) ?? [];
    if (givers) return { kind: "supply", exporters: countries(givers), factor: Number(factor) };
    throw new Error("This link is damaged, so its scenario cannot be read.");
  });
  const scenario = { changes };
  validate(scenario, ids);
  return scenario;
}

// ---- Sentences ----------------------------------------------------------------------------------

const dollars = (x: number) =>
  x.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 6 });
const percentage = (x: number) => x.toLocaleString("en-US", { style: "percent", maximumFractionDigits: 6 });

export function describeDuty({ percent, perKg, rule }: Duty): string {
  if (perKg === 0) return percent === 0 ? "no duty" : percentage(percent);
  const kilo = `${dollars(perKg)} per kg`;
  if (percent === 0) return kilo;
  return rule === "max" ? `${percentage(percent)} or ${kilo}, whichever is higher,` : `${percentage(percent)} plus ${kilo}`;
}

/** Names that need "the": the United States, the Solomon Islands, the Dominican Republic. */
const NEEDS_THE = /^(United|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros)|Islands|Republic|Territor|Union/i;
export const inSentence = (name: string): string => (NEEDS_THE.test(name) ? `the ${name}` : name);

/** The whole scenario as one sentence. `nameOf` turns a country's id into its name. */
export function describe({ changes }: Scenario, nameOf: (id: string) => string): string {
  const countries = (list: string[] | "all" | "general") => {
    if (list === "all") return "every country";
    if (list === "general") return "every country without a trade deal";
    const names = list.map(nameOf).map(inSentence);
    const shown = names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more countries`] : names;
    return shown.length === 1 ? shown[0]! : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
  };
  const does = (list: string[], verb: string) => `${countries(list)} ${verb}${list.length === 1 ? "s" : ""}`;

  const parts = changes.map((c) => {
    switch (c.kind) {
      case "duty":
        return `${does(c.importers, "charge")} ${describeDuty(c.duty)} on used clothes from ${countries(c.exporters)}`;
      case "today":
        return `${does(c.importers, "keep")} the rules on used clothes as they were`;
      case "ban":
        return `${does(c.importers, "ban")} used clothes from ${countries(c.exporters)}`;
      case "exportBan":
        return `${does(c.exporters, "stop")} selling used clothes to ${countries(c.importers)}`;
      case "supply": {
        const change = `${percentage(Math.abs(c.factor - 1))} ${c.factor < 1 ? "fewer" : "more"}`;
        return `${does(c.exporters, "give")} away ${change} used clothes`;
      }
    }
  });
  const sentence = parts.join(", and ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}
