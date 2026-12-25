// Loads the files in public/data, keeps them, and answers questions about them.
import { decodeFlows, type Country, type Flows, type Yearly } from "../data/format.ts";
import type { Land } from "./globe/land.ts";
import type { LandReply } from "./globe/land.worker.ts";
import type { Side } from "./link.ts";
import type { Unit } from "./numbers.ts";
import { WORLD } from "./places.ts";

/** Another one whenever a file changes (vite.config.ts). The tests run without it. */
declare const __DATA__: string | undefined;

/** Pages sit in folders of their own, so the data is found from the site's root, never from the page. */
export function dataAddress(file: string): string {
  const address = new URL(`${document.documentElement.dataset.root ?? "./"}data/${file}`, location.href);
  if (typeof __DATA__ !== "undefined") address.searchParams.set("v", __DATA__);
  return address.href;
}

export type Atlas = { countries: Country[]; byId: Map<string, Country>; yearly: Yearly };
/** Everything known about the years on screen. `flows` has one entry for each year. */
export type Trade = { atlas: Atlas; years: number[]; flows: Flows[] };

const kept = new Map<string, Promise<unknown>>();
/** Asks for a file once. A failure is forgotten, so trying again really tries again. */
export function once<T>(file: string, read: (reply: Response) => Promise<T>): Promise<T> {
  const old = kept.get(file) as Promise<T> | undefined;
  if (old) return old;
  const asked = fetch(dataAddress(file)).then((reply) => {
    if (!reply.ok) throw new Error(`${file} did not load (${reply.status})`);
    return read(reply);
  });
  kept.set(file, asked);
  asked.catch(() => kept.delete(file));
  return asked;
}

/** The file has a straight apostrophe in Côte d’Ivoire. The search takes both. */
export const loadCountries = (): Promise<Country[]> =>
  once("countries.json", async (r) => ((await r.json()) as Country[]).map((c) => ({ ...c, name: c.name.replace("'", "’") })));

export async function loadAtlas(): Promise<Atlas> {
  const [countries, yearly] = await Promise.all([loadCountries(), once("yearly.json", (r) => r.json() as Promise<Yearly>)]);
  return { countries, yearly, byId: new Map(countries.map((c) => [c.id, c])) };
}
export const loadFlows = (year: number): Promise<Flows> =>
  once(`flows/${year}.bin`, (r) => r.arrayBuffer().then(decodeFlows));

export async function loadTrade(years: number[]): Promise<Trade> {
  const [atlas, ...flows] = await Promise.all([loadAtlas(), ...years.map(loadFlows)]);
  return { atlas, years, flows };
}

let land: Promise<Land> | undefined;
/** The map, from world.json. Read and worked out in a worker, so the page stays smooth. */
export function loadLand(): Promise<Land> {
  land ??= new Promise<Land>((done, fail) => {
    const worker = new Worker(new URL("./globe/land.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<LandReply>) => ("land" in data ? done(data.land) : fail(new Error(data.failed)));
    worker.onerror = () => fail(new Error("The map did not load"));
    worker.postMessage(dataAddress("world.json"));
  });
  land.catch(() => (land = undefined));
  return land;
}

// ---- Questions. These only read what they are given, so the tests run them on the real files. ----

/** In the unit asked for. The files hold thousands of dollars. */
const measured = (flows: Flows, unit: Unit) => (n: number) => (unit === "tonnes" ? flows.tonnes[n]! : flows.value[n]! * 1000);
const total = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const byTotal = (a: { amounts: number[] }, b: { amounts: number[] }) => total(b.amounts) - total(a.amounts);

/**
 * A trading partner, with one amount for each year asked about. `guessed` are the years in which its weight is an estimate,
 * and `unlisted` has, for each year, whose own list falls short, and how far (`Flows.unlisted`). In a year that is `silent`,
 * one of the two sent no report, or one without this side of its trade, so there is no list to look at.
 */
export type Partner = { country: Country; amounts: number[]; guessed: number[]; unlisted: number[]; silent?: boolean[] };
/** Has this place no list of its own for what it bought or shipped in that year? */
export const noList = (c: Pick<Country, "unreported" | "gaps"> | undefined, side: Side, year: number): boolean => Boolean(c?.unreported?.includes(year) || c?.gaps?.[side]?.includes(year));
const silentIn = (years: number[], seller?: Country, buyer?: Country) => years.map((year) => noList(seller, "ships", year) || noList(buyer, "buys", year));

/** Who a place buys from (or ships to), largest first over all the years asked about. */
export function partners({ atlas, flows }: Pick<Trade, "atlas" | "flows">, place: string, side: Side, unit: Unit): Partner[] {
  const me = atlas.countries.findIndex((c) => c.id === place);
  const found = new Map<number, number[]>();
  const guessed = new Map<number, number[]>();
  const unlisted = new Map<number, number[]>();
  flows.forEach((f, k) => {
    const mine = side === "buys" ? f.to : f.from;
    const theirs = side === "buys" ? f.from : f.to;
    const read = measured(f, unit);
    for (let n = 0; n < mine.length; n++) {
      if (place !== WORLD && mine[n] !== me) continue;
      let amounts = found.get(theirs[n]!);
      if (!amounts) {
        found.set(theirs[n]!, (amounts = flows.map(() => 0)));
        unlisted.set(theirs[n]!, flows.map(() => 0));
      }
      amounts[k]! += read(n);
      if (place === WORLD) continue; // a sum of many routes
      unlisted.get(theirs[n]!)![k] = f.unlisted[n]!;
      if (f.estimated[n] && unit === "tonnes") guessed.set(theirs[n]!, [...(guessed.get(theirs[n]!) ?? []), f.year]);
    }
  });
  const years = flows.map((f) => f.year);
  return [...found]
    .map(([n, amounts]) => {
      const pair = [atlas.countries[n]!, atlas.countries[me]];
      return { country: pair[0]!, amounts, guessed: guessed.get(n) ?? [], unlisted: unlisted.get(n)!, silent: silentIn(years, ...(side === "buys" ? pair : pair.toReversed())) };
    })
    .sort(byTotal);
}

export type WorldRoute = { from: Country; to: Country } & Omit<Partner, "country">;
/** Every route in the world, largest first over all the years asked about. */
export function routes({ atlas, flows }: Pick<Trade, "atlas" | "flows">, unit: Unit): WorldRoute[] {
  const found = new Map<number, number[]>();
  const guessed = new Map<number, number[]>();
  const unlisted = new Map<number, number[]>();
  flows.forEach((f, k) => {
    const read = measured(f, unit);
    for (let n = 0; n < f.from.length; n++) {
      const key = f.from[n]! * 256 + f.to[n]!;
      let amounts = found.get(key);
      if (!amounts) {
        found.set(key, (amounts = flows.map(() => 0)));
        unlisted.set(key, flows.map(() => 0));
      }
      amounts[k]! += read(n);
      unlisted.get(key)![k] = f.unlisted[n]!;
      if (f.estimated[n] && unit === "tonnes") guessed.set(key, [...(guessed.get(key) ?? []), f.year]);
    }
  });
  const years = flows.map((f) => f.year);
  return [...found]
    .map(([key, amounts]) => {
      const [from, to] = [atlas.countries[key >> 8]!, atlas.countries[key & 255]!];
      return { from, to, amounts, guessed: guessed.get(key) ?? [], unlisted: unlisted.get(key)!, silent: silentIn(years, from, to) };
    })
    .sort(byTotal);
}

/** What a place bought or shipped in every year of the data. */
export function history({ yearly }: Atlas, place: string, side: Side, unit: Unit): { year: number; amount: number }[] {
  const table = side === "buys" ? (unit === "tonnes" ? yearly.usedInTonnes : yearly.usedInValue) : unit === "tonnes" ? yearly.usedOutTonnes : yearly.usedOutValue;
  const scale = unit === "tonnes" ? 1 : 1000;
  const rows = place === WORLD ? Object.values(table) : table[place] ? [table[place]] : [];
  return yearly.years.map((year, n) => ({ year, amount: scale * total(rows.map((row) => row[n]!)) }));
}

/** How much of a place's tonnes are estimates, because the recorded weights can't be right. Only years with a quarter or more. */
export const estimatedShares = ({ yearly }: Atlas, place: string, side: Side): Record<number, number> =>
  yearly.estimated[side === "buys" ? "usedIn" : "usedOut"][place] ?? {};

/** The side a place opens on: whichever is larger in the years shown. */
export function largerSide(atlas: Atlas, place: string, years: number[]): Side {
  const sum = (side: Side) => total(history(atlas, place, side, "tonnes").filter((h) => years.includes(h.year)).map((h) => h.amount));
  return sum("ships") > sum("buys") ? "ships" : "buys";
}
