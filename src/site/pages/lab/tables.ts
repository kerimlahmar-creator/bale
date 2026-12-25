// How the lab's numbers read in its tables and headings. Tonnes on record are written in full. Dollars and whatever the
// model says get three digits.
import type { Change, Range } from "../../../model/types.ts";
import { brief, share, threeDigits } from "../../numbers.ts";
import type { Line, Moved } from "./answer.ts";
import { spreadOf } from "./say.ts";

const MINUS = "−";
/** Nothing and next to nothing have no direction. */
const signed = (x: number, text: string) => (/^[^a-z<]*[1-9]/.test(text) ? `${x < 0 ? MINUS : "+"}${text}` : text);

/** "$64.9m", "$180m". Dollars stay in millions, so that a column can be compared. */
function dollars(x: number): string {
  const millions = threeDigits(Math.abs(x)) / 1e6;
  if (millions < 0.001) return "$0";
  return `$${millions.toLocaleString("en-US", { maximumFractionDigits: 3 })}m`;
}
/** "+156%", "−0.3%". One decimal below 10%, because that is where most answers for prices are. */
function change(times: number): string {
  const by = Math.abs(times - 1) * 100;
  return signed(times - 1, `${by < 9.95 ? by.toFixed(1) : threeDigits(Math.round(by)).toLocaleString("en-US")}%`);
}
/** A range may wrap after its "to". An amount stays in one piece. */
const GLUE = "\u00A0";
const tonnes = (x: number) => brief(threeDigits(Math.abs(x)), "tonnes").replaceAll(" ", GLUE);

/** The lines whose number is a gain or a loss, and not an amount. */
const GAINS = new Set<Line["id"]>(["buyers", "others", "allBuyers", "sellers", "otherSellers"]);
function written(line: Line, x: number): string {
  if (line.unit === "times") return change(x);
  if (line.unit === "tonnes") return tonnes(x);
  return GAINS.has(line.id) ? signed(x, dollars(x)) : dollars(x);
}

const NAMES: Record<Line["id"], [buys: string, ships: string]> = {
  value: ["Value of imports, before freight", "Value of exports, before freight"],
  revenue: ["Tariff collected", ""],
  price: ["Price at the border, tariff included", "Price at their ports"],
  buyers: ["Buyers’ gain or loss", "Buyers’ gain or loss"],
  others: ["Buyers’ gain or loss, elsewhere", "Buyers’ gain or loss, elsewhere"],
  allBuyers: ["", "Buyers’ gain or loss, worldwide"],
  sellers: ["Sellers’ gain or loss, worldwide", "Sellers’ gain or loss"],
  otherSellers: ["", "Sellers’ gain or loss, elsewhere"],
  newClothes: ["New clothes bought instead", ""],
  shopPrice: ["Price in shops", ""],
};

/** Without a `range`, it is still being worked out. */
export type MoneyRow = { id: Line["id"]; name: string; before: string; after: string; range?: string };
/** `apart` names the buyers with a line of their own in an answer about sellers. */
export function moneyRow(line: Line, side: "buys" | "ships", apart = ""): MoneyRow {
  const fewer = line.unit === "tonnes" && line.after < 0;
  const whose = side === "ships" && line.id === "buyers" ? `, ${apart}` : "";
  return {
    id: line.id,
    name: fewer ? "New clothes no longer bought" : NAMES[line.id][side === "buys" ? 0 : 1] + whose,
    before: line.before === undefined ? "" : dollars(line.before),
    after: written(line, line.after),
    range: line.range && spread(line, line.range),
  };
}

function spread(line: Line, { low, high }: Range): string {
  if (line.unit === "tonnes") {
    if (low < 0 && high > 0) return `${shifted(low)} to ${shifted(high)}`;
    // A fall is written without its minus, so its smaller end comes first.
    return spreadInTable(high <= 0 ? { low: -high, high: -low } : { low, high });
  }
  const [from, to] = [written(line, low), written(line, high)];
  return from === to ? from : `${from} to ${to}`;
}

/** "42,600 to 112,000 t" */
export const spreadInTable = (range: Range): string => spreadOf(range)?.replace(" tonnes", `${GLUE}t`) ?? tonnes((range.low + range.high) / 2);

/** "+7,710 t" */
export const shifted = (x: number): string => signed(x, tonnes(x));

/** `filled` is what the filled-in part of the globe is, for the note under it. */
export type MovedWords = { title: string; head: [string, string]; filled: string; under: string };
/** What the globe and the list beside it show. `name` is whoever the page is about, as it reads in a sentence. */
export function movedWords({ way, arrows, routes, drawn, all }: Moved, name: string, first: Change): MovedWords {
  const extra = first.kind === "supply" && first.factor > 1;
  const title = {
    elsewhere: extra ? "Where the extra would go" : "Where it would go instead",
    here: "Where the extra would come from",
    lost: "Who would get less",
  }[arrows];
  const several = routes.length > 1;
  const does = {
    elsewhere: several ? "grow most" : "grows most",
    here: several ? `to ${name} grow most` : `to ${name} grows most`,
    lost: several ? "shrink most" : "shrinks most",
  }[arrows];
  const whole = { elsewhere: "of all the growth", here: "of all the growth there", lost: "of all the loss" }[arrows];
  return {
    title,
    head: way === "more" ? ["Buys more", "Model adds"] : ["Buys less", "Model takes away"],
    filled: `In black: ${name}.`,
    under: `Arrows point to the buyer. ${several ? `These ${routes.length} routes` : "This route"} ${does}, with ${share(drawn / all)} ${whole}.`,
  };
}
