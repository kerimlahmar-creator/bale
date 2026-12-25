// What the page shows of an outcome: who it is about, their bales, where the clothes go instead, and the money.
// Only adding up and picking out. The model has done the rest.
import type { Country } from "../../../data/format.ts";
import { MIDDLE } from "../../../model/draws.ts";
import { actorsOf, countedApart, cutOff, isOfSellers } from "../../../model/scenario.ts";
import type { Change, Outcome, Pair, Range, Ranges } from "../../../model/types.ts";
import type { Partner } from "../../data.ts";
import type { Side } from "../../link.ts";
import { regionOf, type Color } from "../../places.ts";
import { toRows, type Row } from "../../rows.ts";

export type Subject = {
  /** They buy, or they ship. */
  side: Side;
  /** Whoever's rules or giving changes on that side, whether or not they trade. */
  ids: string[];
  tonnes: Pair;
};

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const added = (pairs: Pair[]): Pair => ({ before: sum(pairs.map((p) => p.before)), after: sum(pairs.map((p) => p.after)) });
const growth = ({ before, after }: Pair) => after - before;
const one = (id: string, list: string[]) => list.includes(id);

const sideOf = (change: Change): Side => (isOfSellers(change) ? "ships" : "buys");

/** The first change decides whose answer it is. */
export function subjectOf(changes: Change[], outcome: Outcome): Subject {
  const { buyers, sellers } = actorsOf({ changes });
  const side = sideOf(changes[0]!);
  const ids = side === "buys" ? buyers : sellers;
  const all = side === "buys" ? outcome.importers : outcome.exporters;
  return { side, ids, tonnes: added(all.filter((c) => one(c.id, ids)).map((c) => c.tonnes)) };
}

/** Nothing moves anywhere, apart from the last digits. */
export const isStill = ({ routes }: Outcome): boolean => routes.every(({ tonnes: { before, after } }) => Math.abs(after - before) <= 1e-6 * before);

/** Who they buy from, or ship to: before and after. Routes that end or start with the same country are added up. */
export function partnersIn({ routes }: Outcome, { side, ids }: Subject, byId: Map<string, Country>): Partner[] {
  const mine = new Set(ids);
  const found = new Map<string, [number, number]>();
  for (const { from, to, tonnes } of routes) {
    const [me, other] = side === "buys" ? [to, from] : [from, to];
    if (!mine.has(me)) continue;
    const amounts = found.get(other) ?? [0, 0];
    found.set(other, [amounts[0] + tonnes.before, amounts[1] + tonnes.after]);
  }
  return [...found]
    .flatMap(([id, amounts]) => (byId.has(id) ? [{ country: byId.get(id)!, amounts, guessed: [], unlisted: [0, 0] }] : []))
    .sort((a, b) => b.amounts[0]! - a.amounts[0]!);
}

/** What a seller ships has the color of its region. For several, it is the region that ships nearly all of it, if one does. */
export function colorOf({ ids }: Subject, { exporters }: Outcome, byId: Map<string, Country>): Color {
  const shipped = new Map<Color, number>();
  for (const { id, tonnes } of exporters) {
    if (ids.includes(id) && byId.has(id)) shipped.set(regionOf(byId.get(id)!).color, (shipped.get(regionOf(byId.get(id)!).color) ?? 0) + tonnes.before);
  }
  const [[color, most] = ["offcut" as const, 0]] = [...shipped].sort((a, b) => b[1] - a[1]);
  return most > 0.9 * [...shipped.values()].reduce((a, b) => a + b, 0) ? color : "offcut";
}

/** The folds of both bales, before and after, in one order. */
export const rowsOf = (subject: Subject, outcome: Outcome, byId: Map<string, Country>): Row[] =>
  toRows(partnersIn(outcome, subject, byId), subject.side, colorOf(subject, outcome, byId));

/**
 * Where the lost tonnes went. `unshipped` is how much less the whole world ships. The rest goes to other buyers, or
 * comes from other sellers. Nothing when trade grows, or when both sides change and the two can't be told apart.
 */
export function lostBy({ side, tonnes }: Subject, changes: Change[], outcome: Outcome): { elsewhere: number; unshipped: number } | undefined {
  const lost = -growth(tonnes);
  const oneSided = changes.every((c) => sideOf(c) === side);
  if (!(lost > 0.01 * tonnes.before) || !oneSided) return undefined;
  const unshipped = Math.min(lost, Math.max(0, -growth(outcome.worldTonnes)));
  return { elsewhere: lost - unshipped, unshipped };
}

/** One country of a group, or of both sides, with its own range. */
export type Member = { id: string; tonnes: Pair; range?: Range };
export function membersOf(side: Side, ids: string[], outcome: Outcome, ranges?: Ranges): Member[] {
  const [all, spread] = side === "buys" ? [outcome.importers, ranges?.importers] : [outcome.exporters, ranges?.exporters];
  return all
    .filter((c) => one(c.id, ids))
    .map((c) => ({ id: c.id, tonnes: c.tonnes, range: spread?.find((r) => r.id === c.id)?.tonnes }))
    .sort((a, b) => b.tonnes.before - a.tonnes.before);
}

/**
 * A ban shuts some of a buyer's suppliers out, and not all of them. The model's price for that buyer is an index that counts
 * their clothes at the choke price (docs/MODEL.md, section 8). Nobody pays that, so the page has no price then.
 */
export function shutsOut(changes: Change[], buyer: string, { routes }: Pick<Outcome, "routes">): boolean {
  const has = (list: string[] | "all", id: string) => list === "all" || list.includes(id);
  const barred = (seller: string) => changes.some((c) => (c.kind === "ban" || c.kind === "exportBan") && has(c.importers, buyer) && has(c.exporters, seller));
  const mine = routes.filter((r) => r.to === buyer);
  return mine.some((r) => r.tonnes.after > 0) && mine.some((r) => r.tonnes.before > 0 && r.tonnes.after === 0 && barred(r.from));
}

export type Shift = { from: string; to: string; tonnes: number };
export type Moved = {
  /** The other countries buy more than before, or less. */
  way: "more" | "less";
  /** What the arrows show: routes to other countries that grow, routes to the subject that grow, or routes that shrink. */
  arrows: "elsewhere" | "here" | "lost";
  /** The largest of them, and what they carry of what all such routes add or lose. */
  routes: Shift[];
  drawn: number;
  all: number;
  /** The countries that change most, then everyone else who changes the same way. */
  countries: { id: string; tonnes: number }[];
  others: { count: number; tonnes: number };
};

/** How many countries are named beside the globe. */
export const LISTED = 8;
/** Ten kilos a year. Below that, "one more country buys more" would be news about rounding. */
const LEAST = 0.01;

/** What happens to everyone whose own rules stay the same. `most` is how many arrows there is room for. */
export function movedBy(changes: Change[], subject: Subject, outcome: Outcome, most: number): Moved {
  const apart = new Set([...actorsOf({ changes }).buyers, ...cutOff(changes)]);
  const rest = outcome.importers.filter((c) => !apart.has(c.id)).map((c) => ({ id: c.id, tonnes: growth(c.tonnes) }));
  const way = sum(rest.map((c) => c.tonnes)) >= 0 && rest.length ? "more" : "less";
  const sign = way === "more" ? 1 : -1;
  const same = rest.filter((c) => sign * c.tonnes > LEAST).sort((a, b) => sign * (b.tonnes - a.tonnes));

  const arrows = way === "more" ? "elsewhere" : subject.side === "buys" && growth(subject.tonnes) > 0 ? "here" : "lost";
  const mine = new Set(subject.ids);
  const shows = {
    elsewhere: (r: Shift) => r.tonnes > 0 && !apart.has(r.to),
    here: (r: Shift) => r.tonnes > 0 && mine.has(r.to),
    lost: (r: Shift) => r.tonnes < 0,
  };
  const routes = outcome.routes
    .map(({ from, to, tonnes }): Shift => ({ from, to, tonnes: growth(tonnes) }))
    .filter(shows[arrows])
    .sort((a, b) => Math.abs(b.tonnes) - Math.abs(a.tonnes));
  const shown = routes.slice(0, most);
  return {
    way,
    arrows,
    routes: shown,
    drawn: Math.abs(sum(shown.map((r) => r.tonnes))),
    all: Math.abs(sum(routes.map((r) => r.tonnes))),
    countries: same.slice(0, LISTED),
    others: { count: Math.max(0, same.length - LISTED), tonnes: sum(same.slice(LISTED).map((c) => c.tonnes)) },
  };
}

/** One line of the money table. Dollars are whole dollars, and a price is how many times what it was. */
export type Line = {
  id: "value" | "revenue" | "price" | "buyers" | "others" | "allBuyers" | "sellers" | "otherSellers" | "newClothes" | "shopPrice";
  unit: "dollars" | "tonnes" | "times";
  before?: number;
  after: number;
  range?: Range;
};
const THOUSAND = 1000;
const times = (r: Range | undefined, k: number): Range | undefined => r && { low: r.low * k, high: r.high * k };

/**
 * What it does to money, and the two rougher guesses. A group's ranges come from the model, which adds the group up in
 * every run. Its members' ranges must never be added. Prices don't add up at all, so a group has none, and neither has
 * a country that buys nothing any more. In an answer about sellers, the buyers that they cut off get a line of
 * their own (`countedApart`).
 */
export function moneyOf({ side, ids, tonnes }: Subject, outcome: Outcome, ranges?: Ranges, changes: Change[] = []): { money: Line[]; rough: Line[] } {
  if (side === "ships") {
    const apart = changes.length ? countedApart({ changes }).buyers : [];
    const rest = outcome.exporters.filter((c) => !one(c.id, ids));
    const [cut, others] = [true, false].map((is) => outcome.importers.filter((c) => one(c.id, apart) === is)) as [typeof outcome.importers, typeof outcome.importers];
    const all = outcome.exporters.filter((c) => one(c.id, ids));
    const spread = ranges?.together.sellers;
    const value = added(all.map((c) => c.value));
    const single = all.length === 1 && tonnes.after > 0 ? all[0] : undefined;
    return {
      money: [
        { id: "value", unit: "dollars", before: value.before * THOUSAND, after: value.after * THOUSAND, range: times(spread?.value, THOUSAND) },
        ...(single ? [{ id: "price", unit: "times", after: single.price, range: ranges?.exporters.find((r) => r.id === single.id)?.price } as const] : []),
        { id: "sellers", unit: "dollars", after: sum(all.map((c) => c.sellers)) * THOUSAND, range: times(spread?.sellers, THOUSAND) },
        ...(rest.length ? [{ id: "otherSellers", unit: "dollars", after: sum(rest.map((c) => c.sellers)) * THOUSAND, range: times(ranges?.otherSellers, THOUSAND) } as const] : []),
        ...(cut.length ? [{ id: "buyers", unit: "dollars", after: sum(cut.map((c) => c.buyers)) * THOUSAND, range: times(ranges?.together.buyers.buyers, THOUSAND) } as const] : []),
        { id: cut.length ? "others" : "allBuyers", unit: "dollars", after: sum(others.map((c) => c.buyers)) * THOUSAND, range: times(ranges?.otherBuyers, THOUSAND) },
      ],
      rough: [],
    };
  }
  const all = outcome.importers.filter((c) => one(c.id, ids));
  const others = outcome.importers.filter((c) => !one(c.id, ids));
  const spread = ranges?.together.buyers;
  const [value, revenue] = [added(all.map((c) => c.value)), added(all.map((c) => c.revenue))];
  const single = all.length === 1 && tonnes.after > 0 && !shutsOut(changes, all[0]!.id, outcome) ? all[0] : undefined;
  const own = ranges?.importers.find((r) => r.id === single?.id);
  return {
    money: [
      { id: "value", unit: "dollars", before: value.before * THOUSAND, after: value.after * THOUSAND, range: times(spread?.value, THOUSAND) },
      { id: "revenue", unit: "dollars", before: revenue.before * THOUSAND, after: revenue.after * THOUSAND, range: times(spread?.revenue, THOUSAND) },
      ...(single ? [{ id: "price", unit: "times", after: single.borderPrice, range: own?.borderPrice } as const] : []),
      { id: "buyers", unit: "dollars", after: sum(all.map((c) => c.buyers)) * THOUSAND, range: times(spread?.buyers, THOUSAND) },
      ...(others.length ? [{ id: "others", unit: "dollars", after: sum(others.map((c) => c.buyers)) * THOUSAND, range: times(ranges?.otherBuyers, THOUSAND) } as const] : []),
      { id: "sellers", unit: "dollars", after: sum(outcome.exporters.map((c) => c.sellers)) * THOUSAND, range: times(ranges?.worldSellers, THOUSAND) },
    ],
    rough: [
      // Only for clothes that are gone. The other way round it could take away more new clothes than a country buys.
      ...(tonnes.after < tonnes.before ? [{ id: "newClothes", unit: "tonnes", after: sum(all.map((c) => c.newClothes)), range: spread?.newClothes } as const] : []),
      ...(single ? [{ id: "shopPrice", unit: "times", after: single.shopPrice, range: own?.shopPrice } as const] : []),
    ],
  };
}

/** Suppliers a buyer has lost because its tariff is as good as a ban, of all it had. */
export function closedTo(id: string, { routes }: Outcome): { closed: number; of: number } {
  const mine = routes.filter((r) => r.to === id && r.tonnes.before > 0);
  return { closed: mine.filter((r) => r.tonnes.after === 0).length, of: mine.length };
}

/** What a kilo costs them at the border on average, in dollars: freight included, before any tariff. */
export function priceOf(ids: string[], { importers }: Pick<Outcome, "importers">): number | undefined {
  const { value, tonnes } = importers.filter((c) => one(c.id, ids)).reduce((all, c) => ({ value: all.value + c.value.before, tonnes: all.tonnes + c.tonnes.before }), { value: 0, tonnes: 0 });
  // Thousand dollars per tonne are dollars per kilo.
  return tonnes > 0 ? (value / tonnes) * (1 + MIDDLE.freight) : undefined;
}
