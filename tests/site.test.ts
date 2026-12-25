// The site's rules, checked on small made-up cases and on the real data files.
import { readFileSync } from "node:fs";
import type { Topology } from "topojson-specification";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decodeFlows, type Country, type RwandaRecords, type Yearly } from "../src/data/format.ts";
import { cloth, endToEnd, parted, placeTag, wireEvery, wrap } from "../src/site/bale/cloth.ts";
import { dataAddress, history as historyOf, once, partners, routes, type Atlas, type Trade } from "../src/site/data.ts";
import { halfReport } from "../src/model/notes.ts";
import { placeFacts, worldFacts } from "../src/site/facts.ts";
import { doubtsAbout, oddYears, reasons, yearInSentence, yearLabel } from "../src/site/doubts.ts";
import { aside } from "../src/site/globe/aside.ts";
import { shapeAt, toLand } from "../src/site/globe/land.ts";
import { MISTAKEN, placeNames, type Name } from "../src/site/globe/names.ts";
import { fromArrow, pick, REACH } from "../src/site/globe/pick.ts";
import { boldOf, draw, makeReady, radiusOf, samplesOf, scaleBy, widthsOf, type Picture, type Route } from "../src/site/globe/picture.ts";
import { arc, dashes, finish, grow, LEAST, lift, seen, spread, widthOf, type Line } from "../src/site/globe/routes.ts";
import { angle, apply, bestLook, between, inReach, onBall, turnTo, undo, whereIs } from "../src/site/globe/sphere.ts";
import { goTo, placeInLink, readLink, start, tidyYears, writeLink, type Side, type View } from "../src/site/link.ts";
import { besides, bothShares, ownShare, partnersLists } from "../src/site/lists.ts";
import { amount, bare, brief, onScale, percent, share, type Unit } from "../src/site/numbers.ts";
import { notesOn } from "../src/site/pages/globe/notes.ts";
import { placeOnGlobe, worldOnGlobe } from "../src/site/pages/globe/onGlobe.ts";
import { everyone, hasEstimate, placeCsv, rowsOf, worldCsv } from "../src/site/pages/globe/tables.ts";
import { search } from "../src/site/parts/search.ts";
import { alsoResells, bannedIn, banOnPaper, LAST_FINAL_YEAR, LAST_RECORD, LAST_YEAR, missingNote, missingYears, nameInSentence, oneSided, regionOf, REGIONS, sentOn, WORLD } from "../src/site/places.ts";
import { toCsv, toRows } from "../src/site/rows.ts";
import { sentence, worldSentence, type Facts } from "../src/site/words.ts";

const read = <T>(file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8")) as T;
const countries = read<Country[]>("countries.json");
const atlas: Atlas = { countries, byId: new Map(countries.map((c) => [c.id, c])), yearly: read<Yearly>("yearly.json") };
const flows = (year: number) => {
  const file = readFileSync(`public/data/flows/${year}.bin`);
  return decodeFlows(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
};
const trade = (...years: number[]): Trade => ({ atlas, years, flows: years.map(flows) });
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
/** The same numbers every time, from 0 to 1. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe("numbers", () => {
  it.each([
    [17579.4, "17,579 tonnes"], [5_467_004, "5.47 million tonnes"], [8.14, "8.1 tonnes"], [1.02, "1 tonne"], [0.4, "400 kg"], [0.0002, "under 1 kg"], [0, "0 tonnes"],
  ])("%f tonnes is written %s", (x, words) => expect(amount(x, "tonnes")).toBe(words));
  it.each([[15_062_311, "$15.1 million"], [6_120_000_000, "$6.12 billion"], [452_310, "$452,000"], [812, "$800"], [81, "$81"]])("%f dollars is written %s", (x, words) => {
    expect(amount(x, "dollars")).toBe(words);
    expect(bare(x, "dollars")).toBe(words);
  });
  it("lines up in tables", () => {
    expect([0, 0.004, 0.452, 3.04, 8.1, 9.97, 4592.4].map((x) => brief(x, "tonnes"))).toEqual(["none", "<0.1 t", "0.5 t", "3.0 t", "8.1 t", "10 t", "4,592 t"]);
    expect([0, 3000, 4_587_000].map((x) => brief(x, "dollars"))).toEqual(["none", "under $0.01m", "$4.59m"]);
    expect([5000, 2, 0.2].map((x) => onScale(x, "tonnes"))).toEqual(["5,000 t", "2 t", "200 kg"]);
  });
  it("never rounds a small share to nothing or a large one to everything", () => {
    expect([0, 0.0004, 0.262, 0.9996, 1].map(percent)).toEqual(["0%", "<1%", "26%", ">99%", "100%"]);
    expect([0.0004, 0.262, 0.9996].map(share)).toEqual(["less than 1%", "26%", "more than 99%"]);
  });
});

describe("the link", () => {
  it("opens on Rwanda, 2017 against 2015", () => {
    expect(readLink("")).toEqual({ place: "RWA", years: [2015, 2017], unit: "tonnes" });
    expect(writeLink(start("RWA"))).toBe("");
  });
  it("gives back every view it writes", () => {
    for (const place of ["RWA", "KEN", "ZA1", "world"])
      for (const years of [[2015, 2017], [2023], [1995], [1995, 2024]])
        for (const side of ["buys", "ships", undefined] as const)
          for (const unit of ["tonnes", "dollars"] as const) {
            const view: View = { place, years, unit, ...(side && { side }) };
            expect(readLink(writeLink(view))).toEqual(view);
          }
  });
  it("ignores what it does not know", () => {
    expect(readLink("?place=nowhere&years=1800-abc&side=up&unit=gold")).toEqual(start("RWA"));
    expect(readLink("?place=XYZ", (id) => atlas.byId.has(id)).place).toBe("RWA");
    expect(["", "?place=XYZ", "?place=Narnia", "?place=World"].map(placeInLink)).toEqual([undefined, "XYZ", "NARNIA", WORLD]); // the page says there is none
  });
  it("takes a code in any case", () => {
    expect(readLink("?place=ken")).toEqual(readLink("?place=KEN"));
    expect(readLink("?place=World").place).toBe(WORLD);
  });
  it("puts two years in order, and a year against itself is one year", () => {
    expect(tidyYears([2017, 2015])).toEqual([2015, 2017]);
    expect(tidyYears([2015, 2015])).toEqual([2015]);
    expect(tidyYears([1994, 2025, 2001.5, NaN, 2001])).toEqual([2001]);
  });
  it("opens every place on its own newest year that is final and complete, and Rwanda on the years around its tariff", () => {
    for (const { id } of [...countries, { id: WORLD }]) {
      if (id === "RWA") continue;
      const { years } = start(id);
      if (id in LAST_RECORD) continue;
      const sound = (year: number) => year <= LAST_FINAL_YEAR && !missingYears(id, "buys").includes(year) && !missingYears(id, "ships").includes(year);
      expect(years.map(sound), id).toEqual([true]);
      expect(sound(years[0]! + 1), id).toBe(false);
    }
  });
  it("opens a place that has ended, or stopped, on its last year with a record", () => {
    const ended = countries.flatMap(({ id }): [string, number][] => {
      const with_ = historyOf(atlas, id, "buys", "tonnes").filter((h, n) => h.amount + historyOf(atlas, id, "ships", "tonnes")[n]!.amount > 0);
      const year = with_.filter((h) => h.year <= LAST_FINAL_YEAR).at(-1)!.year;
      return year < LAST_FINAL_YEAR ? [[id, year]] : [];
    });
    expect(Object.fromEntries(ended)).toEqual(LAST_RECORD);
    expect([start("ANT"), readLink("?place=ANT")].map((v) => v.years)).toEqual([[2010], [2010]]);
  });
  it("gives another place its own years, unless someone has picked some", () => {
    expect(goTo(start("RWA"), "UGA")).toEqual({ place: "UGA", years: start("UGA").years, side: undefined });
    expect(goTo(start("UGA"), "RWA").years).toEqual([2015, 2017]);
    expect(goTo({ ...start("RWA"), years: [2000] }, "UGA").years).toEqual([2000]);
    expect(goTo({ ...start("UGA"), years: [2010, 2020] }, "world").years).toEqual([2010, 2020]);
  });
});

describe("the sentence", () => {
  const history = (amounts: Record<number, number>, other: Record<number, number> = {}) =>
    Array.from({ length: 30 }, (_, n) => 1995 + n).map((year) => ({ year, amount: amounts[year] ?? 0, other: other[year] ?? 0 }));
  const say = (facts: Partial<Facts>) => sentence({ name: "Kenya", side: "buys", unit: "tonnes", years: [2015, 2017], history: history({}), ...facts });
  const last = (amounts: Record<number, number>) => say({ history: history(amounts) }).split(". ")[1];

  it.each([
    ["rising", { 2015: 1000, 2017: 1380 }, "Kenya bought 1,380 tonnes of used clothing in 2017, 38% more than two years before."],
    ["falling", { 2015: 1000, 2017: 720 }, "Kenya bought 720 tonnes of used clothing in 2017, 28% less than two years before."],
    ["flat", { 2015: 1000, 2017: 1020 }, "Kenya bought 1,020 tonnes of used clothing in 2017, about the same as two years before."],
    ["halved", { 2015: 1000, 2017: 490 }, "Kenya bought 490 tonnes of used clothing in 2017, about half what it bought two years before."],
    ["doubled", { 2015: 1000, 2017: 2050 }, "Kenya bought 2,050 tonnes of used clothing in 2017, about twice what it bought two years before."],
    ["grew many times", { 2015: 100, 2017: 1210 }, "Kenya bought 1,210 tonnes of used clothing in 2017, 12 times what it bought two years before."],
    ["nearly gone", { 2015: 90_000, 2017: 30 }, "Kenya bought 30 tonnes of used clothing in 2017, over 99% less than two years before."],
    ["tiny", { 2015: 2, 2017: 7.5 }, "Kenya bought 7.5 tonnes of used clothing in 2017, up from 2 tonnes two years before."],
    ["only the later year", { 2017: 300 }, "Kenya bought 300 tonnes of used clothing in 2017. There is no record of any in 2015."],
    ["only the earlier year", { 2015: 300 }, "There is no record of Kenya buying used clothing in 2017. In 2015 it bought 300 tonnes."],
    ["neither year", { 1999: 300 }, "There is no record of Kenya buying used clothing in 2015 or 2017. The last record is from 1999: 300 tonnes."],
    ["no year at all", {}, "There is no record of Kenya buying used clothing in any year since 1995."],
  ])("%s", (_, amounts, words) => expect(say({ history: history(amounts), missing: { years: [2018, 2019, 2020, 2021, 2022, 2023], what: "most of it" } })).toBe(words));

  it("says where things stand now", () => {
    const now = (amount: number) => last({ 2015: 1000, 2017: 500, 2023: amount });
    expect(now(980)).toBe("By 2023 it was back to 980 tonnes.");
    expect(now(700)).toBe("By 2023 it was buying 700 tonnes.");
    expect(now(0)).toBe("There is no record of any in 2023.");
    expect(say({ history: history({ 2015: 500, 2017: 1000, 2023: 510 }) })).toMatch(/ By 2023 it was back to 510 tonnes\.$/);
  });
  it("says 'back' only of a level that was there before", () => {
    expect(last({ 2015: 1000, 2017: 500, 2023: 30_000 })).toBe("By 2023 it was buying 30,000 tonnes.");
    expect(last({ 2010: 28_000, 2015: 1000, 2017: 500, 2023: 30_000 })).toBe("By 2023 it was back to 30,000 tonnes.");
    expect(last({ 2015: 500, 2017: 1000, 2023: 40 })).toBe("By 2023 it was down to 40 tonnes.");
    expect(last({ 2010: 42, 2015: 500, 2017: 1000, 2023: 40 })).toBe("By 2023 it was back to 40 tonnes.");
    // Every place, both sides, every pair of years.
    let [up, down] = [0, 0];
    for (const country of atlas.countries)
      for (const side of ["buys", "ships"] as const) {
        const all = historyOf(atlas, country.id, side, "tonnes").map((h) => ({ ...h, other: 0 }));
        for (let a = 0; a < all.length; a++)
          for (let b = a + 1; b < all.length; b++) {
            const said = say({ side, years: [all[a]!.year, all[b]!.year], history: all });
            if (!said.includes(" was back to ")) continue;
            const seen = all.slice(0, b + 1).map((h) => h.amount).filter((x) => x > 0);
            const newest = all.find((h) => h.year === LAST_FINAL_YEAR)!.amount;
            if (all[b]!.amount < all[a]!.amount) {
              up++;
              expect(newest, said).toBeLessThanOrEqual(Math.max(...seen) * 1.1);
            } else {
              down++;
              expect(newest, said).toBeGreaterThanOrEqual(Math.min(...seen) * 0.9);
            }
          }
      }
    expect([up > 1000, down > 1000]).toEqual([true, true]);
  }, 30_000); // a second, unless the computer is busy
  it("says so when a fall is measured from a peak", () => {
    const fall = (peak: number, before: number[], later = 500, estimated: Facts["estimated"] = {}) =>
      say({ missing: { years: [2018, 2019, 2020, 2021, 2022, 2023], what: "most of it" }, estimated, history: history({ ...Object.fromEntries(before.map((x, n) => [2015 - before.length + n, x])), 2015: peak, 2017: later }) });
    expect(fall(1000, [600, 700, 500])).toBe("Kenya bought 500 tonnes of used clothing in 2017, about half what it bought at its 2015 peak.");
    expect(fall(1000, [600, 700, 500], 750)).toMatch(/2017, 25% less than at its 2015 peak\.$/);
    expect(fall(1000, [900, 950, 900])).toMatch(/two years before\.$/); // no odd year
    expect(fall(1000, [1200, 600, 700, 500])).toMatch(/two years before\.$/); // not the highest
    expect(fall(1000, [700, 500])).toMatch(/two years before\.$/); // too little to compare it with
    expect(fall(1000, [600, 700, 500], 950)).toMatch(/two years before\.$/); // hardly a fall
    expect(fall(1000, [600, 700, 500], 500, { 2015: 0.77 })).toBe(
      "Kenya bought 500 tonnes of used clothing in 2017, about half what it bought two years before. For 77% of the 2015 total, the weight is an estimate from the price.",
    ); // a peak that is mostly an estimate
  });
  it("says so when a quarter or more of the weight is an estimate", () => {
    const one = (estimated: Facts["estimated"]) => say({ years: [2023], history: history({ 2023: 100 }), top: { name: "China", share: 0.17 }, estimated });
    expect(one({ 2023: 0.31 })).toBe("Kenya bought 100 tonnes of used clothing in 2023. The largest supplier was China, with 17%. For 31% of the total, the weight is an estimate from the price.");
    expect(one({ 2015: 0.31 })).not.toContain("estimate");
    // The weight of the largest route is the estimate, or it is only a part of what is estimated.
    const largest = (share: number, estimated: Facts["estimated"]) => say({ years: [2023], history: history({ 2023: 100 }), top: { name: "China", share, guessed: true }, estimated });
    expect(largest(0.31, { 2023: 0.312 })).toBe("Kenya bought 100 tonnes of used clothing in 2023, 31% of it shipped from China. The weight of that part is an estimate from the price.");
    expect(largest(0.17, {})).toBe("Kenya bought 100 tonnes of used clothing in 2023. The largest supplier was China, with 17%. The weight of that part is an estimate from the price.");
    expect(largest(0.31, { 2023: 0.48 })).toMatch(/ For about half of the total, the weight is an estimate from the price\.$/);
    const facts = { history: history({ 2015: 500, 2017: 1000, 2023: 990 }) };
    expect(say({ ...facts, estimated: { 2015: 0.335, 2017: 0.55 } })).toMatch(/ For about a third of the 2015 total and more than half of the 2017 total, the weight is an estimate from the price\.$/);
    expect(say({ ...facts, estimated: { 2023: 0.48 } })).toMatch(/ By 2023 it was buying 990 tonnes, about half of it estimated\.$/);
  });
  it("says so when a year stands out from both of its neighbors, and calls none of those a peak", () => {
    const angola = { 2011: 90_000, 2012: 110_000, 2013: 134_413, 2014: 481_044, 2015: 122_998, 2023: 110_000 };
    const odd = [{ year: 2014, before: 3.58, after: 3.91 }];
    expect(say({ years: [2014], history: history(angola), top: { name: "China", share: 0.17 }, odd })).toBe(
      "Kenya bought 481,044 tonnes of used clothing in 2014. The largest supplier was China, with 17%. The total is 3.6 times the year before’s and 3.9 times the year after’s, so it may be a mistake in the records.",
    );
    const two = say({ years: [2014, 2015], history: history(angola), odd });
    expect(two).toMatch(/^Kenya bought 122,998 tonnes of used clothing in 2015, about a quarter of what it bought the year before\. /);
    expect(two).toMatch(/ The 2014 total is 3\.6 times the year before’s and 3\.9 times the year after’s, so it may be a mistake in the records\.$/);
    expect(say({ years: [2013, 2015], history: history(angola), odd })).not.toContain("mistake");
    expect(say({ years: [2005], history: history({ 2005: 161 }), odd: [{ year: 2005, before: 0.0047, after: 0.22 }] })).toContain("The total is less than 1% of the year before’s and 22% of the year after’s, so");
  });
  it("names the largest partner when there is one year", () => {
    const one = (part: number, side: "buys" | "ships" = "buys") => say({ years: [2023], side, history: history({ 2023: 100 }), top: { name: "China", share: part } });
    expect(one(0.54)).toBe("Kenya bought 100 tonnes of used clothing in 2023, more than half of it shipped from China.");
    expect(one(1)).toMatch(/, all of it shipped from China\.$/);
    expect(one(0.17)).toMatch(/\. The largest supplier was China, with 17%\.$/);
    expect(one(0.6, "ships")).toBe("Kenya shipped 100 tonnes of used clothing in 2023, 60% of it to China.");
  });
  it("treats a year against itself as one year", () => {
    const facts = { history: history({ 2017: 100 }), top: { name: "China", share: 0.5 } };
    expect(say({ ...facts, years: [2017, 2017] })).toBe(say({ ...facts, years: [2017] }));
  });
  it("says so when a place only ships", () => {
    expect(say({ years: [2023], history: history({}, { 2023: 12 }) })).toBe("There is no record of Kenya buying used clothing in 2023. It shipped 12 tonnes that year.");
  });
  it("warns about the newest year, and rests nothing on years with most of it missing", () => {
    expect(say({ years: [2024], history: history({ 2024: 100 }) })).toContain("in 2024 (not final)");
    const doubt = say({ years: [2015, 2023], missing: { years: [2023, 2024], what: "most of what Kenya bought" }, history: history({ 2015: 1000, 2022: 900, 2023: 300 }) });
    expect(doubt).toBe("World trade records for 2023 leave out most of what Kenya bought. The last year without that gap is 2022, with 900 tonnes.");
  });
  it("says what a country's rules are, and what only one side of a trade wrote down", () => {
    const at = (id: string) => countries.find((c) => c.id === id)!;
    expect(banOnPaper(at("NGA"), [2023])).toBe("On paper: banned. Trade records still show used clothes coming in.");
    expect(banOnPaper(at("ZWE"), [])).toBe("On paper: imports need a licence.");
    expect(banOnPaper(at("KEN"), [2023])).toBeUndefined();
    // What came in before a ban, or in the year in which it began, did not come in despite it.
    expect(banOnPaper(at("IDN"), [2014, 2015])).toBe("On paper: banned since 2015.");
    expect(banOnPaper(at("IDN"), [2014, 2016])).toBe("On paper: banned since 2015. Trade records still show used clothes coming in.");
    const holds = (id: string, ...years: number[]) => years.map((year) => bannedIn(at(id).ban, year));
    expect(holds("ARG", 2021, 2022, 2023)).toEqual([true, false, false]);
    expect(holds("SDN", 2021, 2022, 2023)).toEqual([false, false, true]);
    expect(holds("CHN", 2016, 2017, 2023)).toEqual([false, true, true]);
    expect([holds("DOM", 1995), holds("PRY", 2000, 2001), holds("NGA", 1995), holds("KEN", 2023)]).toEqual([[true], [false, true], [true], [false]]);
    // Every note with a year in it is read by one of these words.
    for (const { ban } of countries) if (/\d{4}/.test(ban ?? "")) expect(ban).toMatch(/\b(since|until|of|in)( April| May)? \d{4}/);
    const listed = readFileSync("data/bans.csv", "utf8").trim().split("\n").slice(1).map((line) => line.slice(0, 3));
    expect(countries.filter((c) => c.ban).map((c) => c.id).sort()).toEqual(listed.sort());

    expect(oneSided("COD", "ships")).toBeUndefined();
    expect(oneSided("COD", "buys")).toContain("between 15,000 and 24,000 tonnes a year here since 2017");
    const { years, toCongo, congoGot } = JSON.parse(readFileSync("public/data/rwanda.json", "utf8")) as RwandaRecords;
    const sent = toCongo.filter((_, n) => years[n]! >= 2017);
    expect([Math.min(...sent), Math.max(...sent)].map((t) => Math.floor(t / 1000))).toEqual([15, 23]);
    expect(sent.every((t, n) => (congoGot[years.indexOf(2017) + n] ?? 0) < t / 20)).toBe(true);
  });
  it("says so when most of it went on to another country", () => {
    const transit = (facts: Partial<Facts>) =>
      say({ history: history({ 2010: 50, 2015: 1000, 2017: 500, 2022: 600 }), missing: { years: [2023, 2024], what: "most of it" }, sentOn: { since: 2017, to: "DR Congo" }, ...facts });
    const on = / By Kenya’s own records, most of it has gone on to DR Congo since 2017\.$/;
    expect(transit({})).toMatch(on);
    expect(transit({ years: [2017] })).toMatch(on);
    expect(transit({ years: [2010, 2015] })).toMatch(on); // the sentence goes on to 2022
    expect(transit({ years: [2010] })).not.toMatch(on);
    expect(transit({ years: [2017], side: "ships" })).not.toMatch(on);
  });
  it("is right about Rwanda, by Rwanda's own reports", () => {
    const own = read<RwandaRecords>("rwanda.json");
    const { since } = sentOn("RWA")!;
    own.years.forEach((year, n) => {
      if (year < since) return void expect(own.exports[n]! / own.imports[n]!).toBeLessThan(0.5);
      expect(own.exports[n]! / own.imports[n]!).toBeGreaterThan(0.5);
      expect(own.toCongo[n]! / own.exports[n]!).toBeGreaterThan(0.85);
    });
  });
  it("rests nothing on the years for which the world has less than half of what Rwanda itself reported", () => {
    const own = read<RwandaRecords>("rwanda.json");
    for (const [side, world, mine] of [["buys", atlas.yearly.usedInTonnes, own.imports], ["ships", atlas.yearly.usedOutTonnes, own.exports]] as const) {
      const half = own.years.filter((year, n) => world.RWA![atlas.yearly.years.indexOf(year)]! < mine[n]! / 2);
      expect(missingYears("RWA", side), side).toEqual(half);
    }
  });
  it("explains places that were counted under another name", () => {
    expect(say({ name: "South Sudan", years: [2005], countedIn: { until: 2011, name: "Sudan" } })).toMatch(/ Until 2011 it was counted in Sudan\.$/);
  });
  it("counts the world by what crossed a border", () => {
    const facts = { unit: "tonnes" as const, history: history({ 2015: 4e6, 2022: 5e6, 2023: 5.5e6 }) };
    expect(worldSentence({ ...facts, years: [2023], top: { name: "Europe and Central Asia", share: 0.43 } })).toBe(
      "5.5 million tonnes of used clothing crossed a border in 2023, 43% of it shipped from Europe and Central Asia.",
    );
    expect(worldSentence({ ...facts, years: [2015, 2022] })).toBe(
      "5 million tonnes of used clothing crossed a border in 2022, 25% more than seven years before. By 2023 it was 5.5 million tonnes.",
    );
  });
});

describe("answers from the real files", () => {
  const both = trade(2015, 2017);
  it("knows the largest suppliers of Rwanda over 2015 and 2017", () => {
    const list = partners(both, "RWA", "buys", "tonnes");
    const me = countries.findIndex((c) => c.id === "RWA");
    // Counted again in the plainest way there is.
    const byHand = new Map<string, number>();
    for (const f of both.flows) f.to.forEach((to, n) => to === me && byHand.set(countries[f.from[n]!]!.id, (byHand.get(countries[f.from[n]!]!.id) ?? 0) + f.tonnes[n]!));
    expect(list.map((p) => p.country.id)).toEqual([...byHand].sort((a, b) => b[1] - a[1]).map(([id]) => id));
    expect(list[0]!.country.id).toBe("CHN");
    expect(sum(list.flatMap((p) => p.amounts))).toBeCloseTo(sum([...byHand.values()]), 3);
  });
  it("tells buyers from sellers, and tonnes from dollars, in a world of three countries", () => {
    const [ken, usa, chn] = ["KEN", "USA", "CHN"].map((id) => countries.findIndex((c) => c.id === id)) as [number, number, number];
    const year = (list: [from: number, to: number, tonnes: number, thousands: number][]) => ({
      year: 2000,
      from: Uint8Array.from(list, (f) => f[0]),
      to: Uint8Array.from(list, (f) => f[1]),
      tonnes: Float32Array.from(list, (f) => f[2]),
      value: Float32Array.from(list, (f) => f[3]),
      estimated: Uint8Array.from(list, (f) => Number(f[2] === 20)),
      unlisted: Uint8Array.from(list, (f) => (f[2] === 7 ? 2 : 0)),
    });
    const small = { atlas, flows: [year([[usa, ken, 5, 9], [chn, ken, 7, 2], [ken, usa, 1, 1]]), year([[usa, ken, 20, 3]])] };
    // The seven tonnes are not on their seller's list. A sum of several routes has no such mark.
    expect(partners(small, "KEN", "buys", "tonnes").map((p) => p.unlisted)).toEqual([[0, 0], [2, 0]]);
    expect(partners(small, "CHN", "ships", "dollars").map((p) => p.unlisted)).toEqual([[2, 0]]);
    expect(partners(small, WORLD, "buys", "tonnes").map((p) => p.unlisted)).toEqual([[0, 0], [0, 0], [0, 0]]);
    expect(routes(small, "tonnes").map((r) => r.unlisted)).toEqual([[0, 0], [2, 0], [0, 0]]);
    const say = (list: { country: Country; amounts: number[] }[]) => list.map((p) => [p.country.id, ...p.amounts]);
    expect(say(partners(small, "KEN", "buys", "tonnes"))).toEqual([["USA", 5, 20], ["CHN", 7, 0]]);
    expect(say(partners(small, "KEN", "buys", "dollars"))).toEqual([["USA", 9000, 3000], ["CHN", 2000, 0]]);
    expect(say(partners(small, "KEN", "ships", "tonnes"))).toEqual([["USA", 1, 0]]);
    expect(say(partners(small, "CHN", "ships", "dollars"))).toEqual([["KEN", 2000, 0]]);
    expect(say(partners(small, "CHN", "buys", "tonnes"))).toEqual([]);
    expect(say(partners(small, WORLD, "buys", "tonnes"))).toEqual([["USA", 5, 20], ["CHN", 7, 0], ["KEN", 1, 0]]); // who ships
    expect(say(partners(small, WORLD, "ships", "tonnes"))).toEqual([["KEN", 12, 20], ["USA", 1, 0]]); // who buys
    const paths = (unit: "tonnes" | "dollars") => routes(small, unit).map((r) => [r.from.id, r.to.id, ...r.amounts]);
    expect(paths("tonnes")).toEqual([["USA", "KEN", 5, 20], ["CHN", "KEN", 7, 0], ["KEN", "USA", 1, 0]]);
    expect(paths("dollars")).toEqual([["USA", "KEN", 9000, 3000], ["CHN", "KEN", 2000, 0], ["KEN", "USA", 1000, 0]]);
  });
  it("agrees with the yearly file, in tonnes and in dollars", () => {
    for (const id of ["RWA", "KEN", "USA", "PAK", "NRU"])
      for (const side of ["buys", "ships"] as const) {
        const { totals } = placeFacts(both, id, "tonnes", side);
        const table = side === "buys" ? atlas.yearly.usedInTonnes : atlas.yearly.usedOutTonnes;
        [2015, 2017].forEach((year, k) => expect(Math.abs(totals[k]! - (table[id]?.[year - 1995] ?? 0)), `${id} ${side} ${year}`).toBeLessThan(0.1));
      }
    const dollars = placeFacts(both, "RWA", "dollars").totals[0]!;
    expect(dollars / (atlas.yearly.usedInValue.RWA![2015 - 1995]! * 1000)).toBeCloseTo(1, 3);
  });
  it("counts each route in the world once", () => {
    const all = routes(both, "tonnes");
    expect(new Set(all.map((r) => r.from.id + r.to.id)).size).toBe(all.length);
    expect(sum(all.map((r) => r.amounts[1]!))).toBeCloseTo(sum([...both.flows[1]!.tonnes]), 0);
  });
  it("opens each place on its larger side", () => {
    expect(placeFacts(trade(2023), "USA", "tonnes").side).toBe("ships");
    expect(placeFacts(trade(2023), "KEN", "tonnes").side).toBe("buys");
  });
  it("marks years in which a quarter or more of the weight is an estimate", () => {
    const chile = trade(2010, 2012);
    expect(placeFacts(chile, "CHL", "tonnes", "buys").sentence).toContain("For 81% of the 2010 total and 77% of the 2012 total, the weight is an estimate from the price.");
    expect(placeFacts(chile, "CHL", "tonnes", "buys").doubts[2010]).toEqual(["partly estimated"]);
    expect(placeFacts(chile, "CHL", "dollars", "buys").sentence).not.toContain("estimate"); // dollars are as recorded
    expect(placeFacts(chile, "CHL", "dollars", "buys").doubts).toEqual({ 2024: ["not final"] });
    // The largest seller in the world, because of what it sends to Pakistan. No other large route of that year is an estimate.
    const usa = placeFacts(trade(2023), "USA", "tonnes");
    expect(usa.sentence).toMatch(/^The United States shipped [\d,.]+ (million )?tonnes of used clothing in 2023, 3\d% of it to Pakistan\. The weight of that part is an estimate from the price\.$/);
    expect(usa.partners.slice(0, 40).filter((p) => p.guessed.length).map((p) => p.country.id)).toEqual(["PAK"]);
    expect(rowsOf(usa).filter((r) => String(r.cells[0]).startsWith("≈")).map((r) => [r.id, r.cells[0]])).toEqual([["PAK", "≈ 335,000 t"]]);
    expect(hasEstimate(rowsOf(usa))).toBe(true);
    expect(hasEstimate(rowsOf(placeFacts(trade(2023), "USA", "dollars")))).toBe(false);
    expect(placeCsv(usa).filter((l) => l[4] === 2023 || l[4] === "2023").map((l) => l[1])).toContain("Pakistan");
    expect(yearInSentence(2023, usa.doubts)).toBe("2023 (partly estimated)");
    expect(yearInSentence(2023, usa.doubts, true)).toBe("2023");
    expect(worldFacts(trade(2023), "tonnes").routes.find((r) => r.from.id === "USA" && r.to.id === "PAK")!.guessed).toEqual([2023]);
    expect(placeFacts(trade(2023), "USA", "tonnes").doubts).toMatchObject({ 2021: ["partly estimated"], 2022: ["partly estimated"], 2023: ["partly estimated"], 2024: ["incomplete"] });
  });
  it("marks years that jump up or down and straight back", () => {
    const list = (amounts: number[], from = 2010) => amounts.map((amount, n) => ({ year: from + n, amount }));
    const found = (amounts: number[], from?: number, without?: number[]) => oddYears(list(amounts, from), "tonnes", without).map((o) => o.year);
    expect(found([1000, 3100, 1000])).toEqual([2011]);
    expect(found([3100, 1000, 3100])).toEqual([2011]);
    expect(found([1000, 3000, 1000])).toEqual([]); // three times, and not more
    expect(found([1000, 9000, 9000, 1000])).toEqual([]); // it stayed for a year
    expect(found([100, 900, 100])).toEqual([]); // too small to say
    expect(found([1000, 9000, 0])).toEqual([]); // no record to compare it with
    expect(found([1000, 9000, 1000], 2022)).toEqual([]); // 2024 is not final
    expect(found([1000, 9000, 1000], 2010, [2012])).toEqual([]); // most of 2012 is missing
    expect(oddYears(list([1e6, 3.1e6, 1e6]), "dollars")).toHaveLength(1);
    expect(oddYears(list([1e5, 9e5, 1e5]), "dollars")).toEqual([]);
    // In the real files: Angola and Czechia are the two largest.
    const angola = placeFacts(trade(2014), "AGO", "tonnes", "buys");
    expect(angola.doubts[2014]).toEqual(["possibly a mistake"]);
    expect(angola.sentence).toContain("The total is 3.6 times the year before’s and 3.9 times the year after’s, so it may be a mistake in the records.");
    expect(angola.most).toBeLessThan(200_000);
    expect(placeFacts(trade(2002), "CZE", "tonnes", "buys").doubts[2002]).toEqual(["possibly a mistake"]);
  });
  it("lets a wire be worth the same in every year, by the largest year that can be relied on", () => {
    const { most, history: all } = placeFacts(both, "RWA", "tonnes");
    expect(most).toBe(Math.max(...all.filter((h) => h.year < 2023).map((h) => h.amount)));
    expect(worldFacts(both, "tonnes").most).toBe(worldFacts(trade(2023), "tonnes").most);
    for (const { id } of countries) for (const side of ["buys", "ships"] as const) expect(placeFacts(both, id, "tonnes", side).most, id).toBeGreaterThanOrEqual(0);
  });
  it("tells Rwanda's story without the years that are incomplete", () => {
    const words = placeFacts(both, "RWA", "tonnes").sentence;
    expect(words).toMatch(/^Rwanda bought 1\d,\d{3} tonnes of used clothing in 2017, about half what it bought at its 2015 peak\. By 2022 it was back to 3\d,\d{3} tonnes\. By Rwanda’s own records, most of it has gone on to DR Congo since 2017\.$/);
  });

  it("writes a whole sentence for every place, side, unit and choice of years", () => {
    for (const years of [[2023], [2024], [2015, 2017], [1995, 2011]]) {
      const t = trade(...years);
      for (const c of countries)
        for (const side of ["buys", "ships"] as const)
          for (const unit of ["tonnes", "dollars"] as const) {
            const words = placeFacts(t, c.id, unit, side).sentence;
            expect(words, `${c.id} ${side} ${years}`).toMatch(/^[A-ZÅ$\d].*\.$/);
            expect(words, `${c.id} ${side} ${years}`).not.toMatch(/undefined|NaN|Infinity| {2}|\.\.|[—–·]|donat|-\d/);
          }
      expect(worldFacts(t, "tonnes").sentence).toMatch(/crossed a border/);
    }
  }, 30_000); // under a second, unless the computer is busy
  it("puts every partner in one row, and the rows add up to the total", () => {
    for (const { id } of countries) {
      const facts = placeFacts(both, id, "tonnes");
      expect(sum(facts.rows.map((r) => r.count)), id).toBe(facts.partners.length);
      facts.totals.forEach((t, k) => expect(Math.abs(sum(facts.rows.map((r) => r.amounts[k]!)) - t), id).toBeLessThan(0.06)); // the yearly file has one decimal
      expect(rowsOf(facts)).toHaveLength(facts.rows.length);
    }
  });
  it("writes one total for a year everywhere: over the bale, in the sentence, in the table and on the column", () => {
    const years = [2015, 2022];
    const t = trade(...years);
    for (const unit of ["tonnes", "dollars"] as const)
      for (const { id } of [...countries, { id: WORLD }])
        for (const side of id === WORLD ? (["buys"] as const) : (["buys", "ships"] as const)) {
          const facts = id === WORLD ? worldFacts(t, unit) : placeFacts(t, id, unit, side);
          years.forEach((year, k) => {
            const kept = historyOf(atlas, id, side, unit).find((h) => h.year === year)!.amount;
            const here = `${id} ${side} ${year} ${unit}`;
            // The column of a year that is on the page, and of the same year on a page that shows others.
            expect(amount(facts.history.find((h) => h.year === year)!.amount, unit), here).toBe(amount(facts.totals[k]!, unit));
            if (kept >= (unit === "tonnes" ? 10 : 10_000)) expect(amount(kept, unit), here).toBe(amount(facts.totals[k]!, unit));
          });
        }
  });
  it("puts folds in the order of the regions, and keeps it over both years", () => {
    const { rows } = placeFacts(both, "RWA", "tonnes");
    const order = rows.map((r) => REGIONS.findIndex((g) => g.color === r.color));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(rows.filter((r) => r.count === 1 && !r.id.startsWith("rest")).length).toBe(8);
    expect(rows.at(-1)!.name).toBe("Sub-Saharan Africa and Latin America");
  });
  it("starts the table with the largest in the last year, and ends it with the rest of each region", () => {
    for (const facts of [placeFacts(both, "RWA", "tonnes"), placeFacts(both, "USA", "dollars"), worldFacts(both, "tonnes")]) {
      const amounts = new Map(facts.rows.map((r) => [r.id, r.amounts.at(-1)!]));
      const order = rowsOf(facts).map((r) => ({ rest: r.id.startsWith("rest"), amount: amounts.get(r.id)! }));
      expect(order).toEqual([...order].sort((a, b) => Number(a.rest) - Number(b.rest) || b.amount - a.amount));
    }
  });
  it("says how much the drawn arrows carry", () => {
    const facts = placeFacts(both, "RWA", "tonnes");
    const { routes: drawn, title, caption, names } = placeOnGlobe(atlas, facts, false);
    const carried = Math.round((100 * sum(drawn.map((r) => r.amount))) / facts.totals[1]!);
    expect(title).toBe("Arrows show 2017 and point to the buyer.");
    expect(caption).toBe(`The 8 largest suppliers over both years, with ${carried}% of the 2017 total.`);
    expect(placeOnGlobe(atlas, placeFacts(trade(2023), "KEN", "tonnes"), false).caption).toMatch(/^The 8 largest suppliers, with \d\d% of the total\.$/);
    // In dollars, 2011 is an odd year: 7 times as much as any other. It does not make the arrows of the others thin.
    const [ghana, odd] = [2023, 2011].map((year) => placeOnGlobe(atlas, placeFacts(trade(year), "GHA", "dollars", "ships"), false));
    expect(ghana!.scale.amount).toBeLessThan(20_000_000);
    expect(odd!.scale.amount).toBeGreaterThan(100_000_000);
    expect(ghana!.caption).toMatch(/ All of them are small for this place: the key is the same for every year\.$/);
    expect(drawn.every((r) => r.to === "RWA")).toBe(true);
    expect(names[0]!.id).toBe("CHN");
    const world = worldOnGlobe(atlas, worldFacts(trade(2023), "tonnes"), true);
    expect(world.routes).toHaveLength(40);
    expect(world.caption).toMatch(/^These 40 routes carry \d\d% of the tonnes\.$/);
    expect(world.title).toBe("Arrows show 2023 and point to the buyer.");
    // Nothing to show, so nothing to say about arrows.
    expect(placeOnGlobe(atlas, placeFacts(trade(2023), "ANT", "tonnes"), false)).toMatchObject({ routes: [], title: "", caption: "" });
  });
  it("says under the bales what to know about the records", () => {
    const on = (id: string, year: number, side?: "buys" | "ships") => notesOn(atlas, id, [year], placeFacts(trade(year), id, "tonnes", side));
    // Of Chile's largest suppliers, one never confirmed what it shipped.
    expect(on("CHL", 2023)).toEqual(["World trade records have no report from Anguilla for 2023. What came from there is only what Chile wrote down."]);
    expect(on("AIA", 2023, "ships")[0]).toMatch(/^World trade records have no report from Anguilla itself for 2009 to 2024\. What it shipped is only what its buyers wrote down, so some may be missing, and some may have come from another place\.$/);
    expect(on("AIA", 2023, "buys")[0]).toMatch(/, only what its partners reported, so some trade may be missing\.$/);
    expect(on("KEN", 2023)).toEqual([]);
    expect(notesOn(atlas, WORLD, [2024])).toEqual([missingNote(WORLD, undefined)].filter(Boolean));
    // Two or more suppliers are one sentence.
    const both = countries.map((c) => on(c.id, 2023, "buys").find((n) => /^World trade records have no report from (?!.* itself )/.test(n))).filter((n) => n !== undefined);
    expect(both.length).toBeGreaterThan(8);
    expect(both.some((n) => / and .* for 2023\. /.test(n))).toBe(true);
  });
  it("says whose word it is when a seller's own list lacks what a buyer wrote down", () => {
    // The first view. Its largest arrow is China's.
    expect(notesOn(atlas, "RWA", [2015, 2017], placeFacts(both, "RWA", "tonnes"))[0]).toBe(
      "The lists of China, the United Arab Emirates and Canada for one or both of 2015 and 2017 have little or nothing for Rwanda. What came from them is only what Rwanda wrote down.",
    );
    const from = (id: string, amounts: number[], unlisted: number[]) => ({ country: atlas.byId.get(id)!, amounts, guessed: [], unlisted });
    const [usa, deu, pak, are] = [from("USA", [91, 60], [0, 0]), from("DEU", [9, 40], [2, 1]), from("PAK", [30, 30], [2, 2]), from("ARE", [30, 5], [1, 1])];
    const kenya = (years: number[], ...list: ReturnType<typeof from>[]) => partnersLists("Kenya", "buys", list, years);
    expect(kenya([2015, 2017], usa)).toBeUndefined();
    expect(kenya([2015, 2017], usa, pak)).toBe("Pakistan’s own lists for 2015 and 2017 have little or nothing for Kenya. What came from there is only what Kenya wrote down.");
    // Germany sold less than a tenth of it in the first year.
    expect(kenya([2015, 2017], usa, deu)).toBe("Germany’s own list for 2017 has less than half of what came from there. The rest is only what Kenya wrote down.");
    expect(kenya([2015, 2017], usa, pak, are)).toBe(
      "The lists of Pakistan and the United Arab Emirates for one or both of 2015 and 2017 have less than half of what came from them. The rest is only what Kenya wrote down.",
    );
    const three = (id: string, ...unlisted: number[]) => from(id, [10, 10, 10], unlisted);
    expect(kenya([2021, 2022, 2023], three("PAK", 2, 2, 2), three("CHN", 2, 2, 2))).toBe(
      "The lists of Pakistan and China for 2021 to 2023 have little or nothing for Kenya. What came from them is only what Kenya wrote down.",
    );
    expect(kenya([2021, 2022, 2023], three("PAK", 2, 0, 2), three("CHN", 0, 2, 2), three("USA", 0, 0, 1))).toBe(
      "The lists of Pakistan, China and the United States for some or all of 2021 to 2023 have less than half of what came from them. The rest is only what Kenya wrote down.",
    );
    // For a country's own lists, for several countries and for the world, it is only how much of the trade.
    expect(bothShares([usa, deu, pak], [2015, 2017])).toBe(
      "For 42% of this trade, one side’s own lists for 2015 and 2017 are missing or have less than half. The rest is only what the other side wrote down.",
    );
    const two = (mark: number) => [from("KEN", [8], [0]), from("UGA", [2], [mark])];
    expect(ownShare("the United States", "ships", two(1), [2022])).toBe(
      "For 20% of this trade, the United States’ own list for 2022 has less than half, or nothing. The rest is only what the buyers wrote down.",
    );
    expect(bothShares(two(1), [2022])).toBe("For 20% of this trade, one side’s own list for 2022 is missing or has less than half. The rest is only what the other side wrote down.");
    // Where one of the two sent no report there is no list to look at. That counts too.
    const unheard = { ...from("ARE", [15], [0]), silent: [true] };
    expect(bothShares([from("KEN", [85], [0]), unheard], [2022])).toMatch(/^For 15% of this trade, /);
    expect(bothShares([from("KEN", [65], [0]), from("UGA", [20], [3]), unheard], [2022])).toMatch(/^For 35% of this trade, /);
    expect(bothShares([from("KEN", [95], [0]), from("UGA", [5], [2])], [2022])).toBeUndefined();
    expect(bothShares([], [2022])).toBeUndefined();
  });
  it("says the same when it is the buyer's list that lacks what a seller wrote down", () => {
    const to = (id: string, amounts: number[], unlisted: number[]) => ({ country: atlas.byId.get(id)!, amounts, guessed: [], unlisted });
    const usa = (years: number[], ...list: ReturnType<typeof to>[]) => partnersLists("the United States", "ships", list, years);
    expect(usa([2022, 2023], to("NGA", [50, 50], [4, 4]), to("KEN", [50, 50], [2, 1]))).toBe(
      "Nigeria’s own lists for 2022 and 2023 have little or nothing from the United States. What went there is only what the United States wrote down.",
    );
    expect(usa([2023], to("NGA", [50], [4]), to("IND", [50], [3]))).toBe(
      "The lists of Nigeria and India for 2023 have less than half of what went to them. The rest is only what the United States wrote down.",
    );
    // A buyer's page doesn't say it of a supplier, whose list has it. It gives the part that its own list lacks.
    const [chn, are] = [to("CHN", [60, 60, 10], [4, 0, 4]), to("ARE", [40, 40, 90], [1, 0, 0])];
    expect(partnersLists("India", "buys", [chn], [2021, 2022, 2023])).toBeUndefined();
    expect(ownShare("India", "buys", [chn, are], [2021, 2022, 2023])).toBe(
      "For 23% of this trade, India’s own lists for 2021 to 2023 have less than half, or nothing. The rest is only what the sellers wrote down.",
    );
    expect(ownShare("India", "buys", [chn, are], [2021, 2022, 2023], [2023])).toBe("For 10% of this trade, India’s own list for 2023 has less than half, or nothing. The rest is only what the sellers wrote down.");
    expect(ownShare("India", "buys", [chn, are], [2021, 2022, 2023], [2022])).toBeUndefined();
    expect(bothShares([chn, are], [2021, 2022, 2023])).toBe(
      "For 37% of this trade, one side’s own lists for 2021 to 2023 are missing or have less than half. The rest is only what the other side wrote down.",
    );
    expect(bothShares([chn, to("ARE", [40], [0])], [2021])).toMatch(/^For 60% of this trade, one side’s own list for 2021 is missing/);
    expect([0, 1, 2, 3, 4, 5, undefined].map((mark) => besides("the United States", "Kenya", mark))).toEqual([
      "", ". The United States’ own list has less than half of it.", ". The United States’ own list has little or nothing of it.",
      ". Kenya’s own list has less than half of it.", ". Kenya’s own list has little or nothing of it.", ". Neither side’s own list has half of it.", "",
    ]);
  });
  it("does not give anybody's word for what neither list has", () => {
    const from = (id: string, amounts: number[], unlisted: number[]) => ({ country: atlas.byId.get(id)!, amounts, guessed: [], unlisted });
    const [rus, chn] = [from("RUS", [60, 60], [5, 5]), from("CHN", [40, 40], [0, 2])];
    expect(partnersLists("Tajikistan", "buys", [rus], [2017, 2018])).toBe("Neither Tajikistan’s own lists for 2017 and 2018 nor Russia’s have half of what came from there. The rest may come from an older list.");
    expect(partnersLists("Tajikistan", "buys", [rus, chn], [2017, 2018])).toBe(
      "China’s own list for 2018 has little or nothing for Tajikistan. What came from there is only what Tajikistan wrote down. " +
        "Neither Tajikistan’s own lists for 2017 and 2018 nor Russia’s have half of what came from there. The rest may come from an older list.",
    );
    expect(partnersLists("Russia", "ships", [from("TJK", [9], [5])], [2017])).toBe("Neither Russia’s own list for 2017 nor Tajikistan’s has half of what went there. The rest may come from an older list.");
    expect(ownShare("Tajikistan", "buys", [rus, chn], [2017, 2018])).toBe(
      "For 60% of this trade, Tajikistan’s own lists for 2017 and 2018 have less than half, or nothing. For 60%, the lists of the sellers don’t have half of it either.",
    );
    expect(bothShares([rus, chn], [2017, 2018])).toBe("For 80% of this trade, one side’s own lists for 2017 and 2018 are missing or have less than half. For 60%, neither side’s list has half.");
    // Without a list on the other side there is nobody whose word it could be.
    const hun = { ...from("HUN", [60, 60], [2, 1]), silent: [true, true] };
    expect(partnersLists("Somalia", "buys", [hun], [2023, 2024])).toBe("Hungary’s own lists for 2023 and 2024 have less than half of what came from there. The rest is on no list now, and may come from an older one.");
    expect(partnersLists("Somalia", "buys", [{ ...hun, silent: [false, true] }], [2023, 2024])).toBe(
      "Hungary’s own list for 2023 has little or nothing for Somalia. What came from there is only what Somalia wrote down. " +
        "Hungary’s own list for 2024 has less than half of what came from there. The rest is on no list now, and may come from an older one.",
    );
    expect(ownShare("Hungary", "ships", [hun], [2023, 2024])).toMatch(/ For 100%, the lists of the buyers don’t have half of it either\.$/);
    expect(bothShares([hun], [2023, 2024])).toMatch(/ For 100%, neither side’s list has half\.$/);
    // The real ones. Russia sold Tajikistan 85% of that year's dollars.
    const page = (id: string, year: number, side: Side = "buys", unit: Unit = "tonnes") => {
      const facts = placeFacts(trade(year), id, unit, side);
      return [facts.sentence, ...notesOn(atlas, id, [year], facts)].join(" ");
    };
    expect(page("TJK", 2017)).toMatch(/ Tajikistan’s own customs counted \$884,000, less than half of the \$3\.8 million here\. For 85% of this trade, the lists of the sellers don’t have half of it either\. Neither Tajikistan’s own list for 2017 nor Russia’s has half of what came from there\./);
    expect(page("TJK", 2017)).not.toMatch(/only what/);
    expect(page("AGO", 2014)).toMatch(/For 5\d% of this trade, Angola’s own list for 2014 has less than half, or nothing\. For \d\d%, the lists of the sellers don’t have half of it either\./);
    expect(page("NGA", 2007, "ships")).toMatch(/ Nigeria’s own customs counted none\. For 96% of this trade, the lists of the buyers don’t have half of it either\./);
    // The part is of what the page shows, tonnes or dollars. The Emirates sold Angola 42% of that year's tonnes, and 26% of its dollars.
    expect(page("ARE", 2014, "ships")).toMatch(/ counted 47,189 tonnes, less than half of that\. For 42% of this trade, the lists of the buyers don’t have half of it either\./);
    expect(page("ARE", 2014, "ships", "dollars")).toMatch(/ For 26% of this trade, the lists of the buyers don’t have half of it either\./);
    // Neither Libya nor Somalia sent a list, so nothing can be "only what they wrote down".
    expect(page("LBY", 2023)).toMatch(/ Belgium’s own list for 2023 has less than half of what came from there\. The rest is on no list now, and may come from an older one\./);
    expect(page("SOM", 2024, "buys", "dollars")).toMatch(/ Hungary’s own list for 2024 has little or nothing for Somalia\. What came from there is on no list now, and may come from an older one\./);
    for (const [id, year] of [["LBY", 2023], ["SOM", 2024]] as const) for (const unit of ["tonnes", "dollars"] as const) expect(page(id, year, "buys", unit)).not.toMatch(/only what (Libya|Somalia)/);
  });
  it("tells a report without one side of the trade from customs that counted none", () => {
    const page = (id: string, year: number, side: Side = "buys") => {
      const facts = placeFacts(trade(year), id, "tonnes", side);
      return [facts.sentence, ...notesOn(atlas, id, [year], facts)].join(" ");
    };
    for (const [id, year, side] of [["IRQ", 2013, "buys"], ["HTI", 1997, "buys"], ["CMR", 2005, "buys"], ["DNK", 1997, "ships"], ["CZE", 1997, "ships"]] as const) {
      const name = nameInSentence(atlas.byId.get(id)!);
      expect(page(id, year, side)).toContain(`The report that ${name} sent for ${year} lacks this part of its trade. World trade records have only what its partners wrote down, so some may be missing.`);
      expect(page(id, year, side)).not.toMatch(/counted none|own list for/);
    }
    expect(page("CHN", 2022)).toMatch(/ China’s own customs counted none, so that is only what the sellers wrote down\./);
    expect(halfReport("Iraq", [2010, 2011, 2013], [2011, 2013])).toBe("The reports that Iraq sent for 2011 and 2013 lack this part of its trade. World trade records have only what its partners wrote down, so some may be missing.");
    expect(halfReport("Iraq", [2010], [2013])).toBeUndefined();
    expect(halfReport("Iraq", undefined, [2013])).toBeUndefined();
    // A seller without a list of its own counts as silent, and a buyer without one too.
    expect(partners(trade(2013), "IRQ", "buys", "tonnes").every((p) => p.silent![0])).toBe(true);
    expect(partners(trade(1997), "DNK", "ships", "tonnes").every((p) => p.silent![0])).toBe(true);
    // Only the side that is missing: the Czech report for 1997 has what it bought.
    expect((["ships", "buys"] as const).map((side) => partners(trade(1997), "CZE", side, "tonnes").every((p) => p.silent![0]))).toEqual([true, false]);
    expect(page("SWE", 1997)).toContain("The report of Denmark for 1997 lacks this part of what it shipped. What came from there is only what Sweden wrote down.");
  });
  it("says what a country's own customs counted, where that is far from the total", () => {
    const lead = (id: string, years: number[], unit: Unit = "tonnes", side: Side = "buys") => placeFacts(trade(...years), id, unit, side).sentence;
    expect(lead("AGO", [2022])).toBe(
      "Angola bought 196,047 tonnes of used clothing in 2022, 80% of it shipped from China. Angola’s own customs counted 93,139 tonnes, less than half of that.",
    );
    expect(lead("AGO", [2017, 2022])).toMatch(/ Angola’s own customs counted 93,139 tonnes in 2022, less than half of the total here\.$/);
    expect(lead("NGA", [2023])).toMatch(/ Nigeria’s own customs counted 817 tonnes, almost none of that\. The rest is only what the sellers wrote down\.$/);
    expect(lead("NGA", [2022, 2023])).toMatch(/ Nigeria’s own customs counted 1,403 tonnes in 2022 and 817 tonnes in 2023, almost none of the totals here\. The rest is only what the sellers wrote down\.$/);
    expect(lead("CHN", [2023])).toMatch(/ China’s own customs counted none, so that is only what the sellers wrote down\.$/);
    expect(lead("CHN", [2022, 2023])).toMatch(/ China’s own customs counted none in 2022 and 2023, so both totals are only what the sellers wrote down\.$/);
    // No weights in its report, so it is said in dollars.
    expect(lead("KOR", [2023], "tonnes", "ships")).toMatch(/ South Korea’s own customs counted \$362\.8 million, more than twice the \$174\.7 million here\.$/);
    expect(lead("BLR", [2021])).toMatch(/ Belarus’ own customs counted 41,447 tonnes, more than twice that\.$/);
    expect(lead("KEN", [2015, 2017])).not.toMatch(/own customs/);
    // The years for which these records leave out most of a trade have a warning of their own.
    expect(lead("RWA", [2023])).not.toMatch(/own customs/);
    // The sentence has said it, so the note under the bales doesn't. It does of the other year.
    const about = (id: string, ...years: number[]) => notesOn(atlas, id, years, placeFacts(trade(...years), id, "tonnes"));
    // The Emirates sent no report for 2024, so they have no list for it that could lack anything.
    expect(about("ARE", 2022, 2024).join(" ")).toMatch(/ the United Arab Emirates’ own list for 2022 has less than half, or nothing\./);
    expect(about("NGA", 2023)).toEqual([expect.stringMatching(/^On paper: banned\. /)]);
    expect(about("PHL", 2022, 2023)[0]).toMatch(/^For \d\d% of this trade, the Philippines’ own list for 2023 has less than half, or nothing\. /);
  });
  it("doesn't call a year a peak if its own customs dispute it", () => {
    const kenya = { name: "Kenya", side: "buys" as const, unit: "tonnes" as const, years: [2016, 2018] };
    const history = [500, 600, 550, 900, 700, 450].map((amount, n) => ({ year: 2013 + n, amount, other: 0 }));
    expect(sentence({ ...kenya, history })).toBe("Kenya bought 450 tonnes of used clothing in 2018, about half what it bought at its 2016 peak.");
    const own = [{ year: 2016, gap: "less" as const, counted: 400, here: 900, unit: "tonnes" as const, alone: false, weightOnly: true }];
    expect(sentence({ ...kenya, history, own })).toBe(
      "Kenya bought 450 tonnes of used clothing in 2018, about half what it bought two years before. Kenya’s own customs counted 400 tonnes in 2016, less than half of the total here.",
    );
  });
  it("applies one rule for places that also resell", () => {
    expect(alsoResells(50, 60, 1000)).toBe(true);
    expect(alsoResells(9, 60, 1000)).toBe(false); // buys less than 1% of the world's
    expect(alsoResells(50, 160, 1000)).toBe(false); // buys less than a third of what it ships
  });
  it("lists every partner once in the table and in the CSV file", () => {
    const facts = placeFacts(both, "RWA", "tonnes");
    expect(new Set(everyone(facts).map((r) => r.id)).size).toBe(facts.partners.length);
    const lines = placeCsv(facts);
    expect(lines[0]).toEqual(["shipped from", "bought by", "region of the shipper", "tonnes in 2015", "tonnes in 2017", "years in which the list of the seller has less than half of it", "years in which the list of the buyer has less than half of it", "years in which the weight is an estimate from the price"]);
    expect(lines).toHaveLength(facts.partners.length + 1);
    expect(lines.find((l) => l[0] === "China")!.slice(5)).toEqual(["2015 and 2017", "", ""]);
    // Nigeria's own list has next to nothing. Where the seller's falls short too, the mark is the seller's.
    const nigeria = placeCsv(placeFacts(trade(2023), "NGA", "tonnes")).slice(1).map((l) => l.slice(4, 6));
    expect(nigeria.filter(([, buyer]) => buyer === "2023").length).toBeGreaterThan(10);
    expect(nigeria.every(([seller, buyer]) => !seller || !buyer)).toBe(true);
    expect(sum(lines.slice(1).map((l) => Number(l[4])))).toBeCloseTo(facts.totals[1]!, 1);
  });
  it("sends the warning about a year along in the file, which travels without the page", () => {
    const heads = (id: string, ...years: number[]) => placeCsv(placeFacts(trade(...years), id, "tonnes", "buys"))[0]!.slice(3, -3);
    expect(heads("RWA", 2023, 2024)).toEqual(["tonnes in 2023 (incomplete)", "tonnes in 2024 (incomplete)"]);
    expect(heads("AGO", 2013, 2014)).toEqual(["tonnes in 2013 (weight disputed)", "tonnes in 2014 (possibly a mistake)"]);
    expect(worldCsv(worldFacts(trade(2023, 2024), "dollars"))[0]!.slice(3, -2)).toEqual(["US dollars in 2023", "US dollars in 2024 (not final)"]);
  });
  it("puts every year of the whole world's file in its own column", () => {
    const years = [2015, 2017];
    const lines = worldCsv(worldFacts(trade(...years), "tonnes"));
    const summed = years.map((_, k) => sum(lines.slice(1).map((l) => Number(l[3 + k]))));
    years.forEach((year, k) => {
      const flows = trade(year).flows[0]!;
      expect(summed[k]! / sum([...flows.tonnes])).toBeCloseTo(1, 4);
      const kenya = lines.slice(1).filter((l) => l[1] === "Kenya");
      expect(sum(kenya.map((l) => Number(l[3 + k])))).toBeCloseTo(sum(partners(trade(year), "KEN", "buys", "tonnes").map((p) => p.amounts[0]!)), 0);
    });
    expect(Math.abs(summed[0]! / summed[1]! - 1)).toBeGreaterThan(0.001); // else a swap would not show
  });
});

describe("rows and files", () => {
  const partner = (id: string, ...amounts: number[]) => ({ country: atlas.byId.get(id)!, amounts, guessed: [], unlisted: amounts.map(() => 0) });
  it("folds small suppliers into the rest of their region", () => {
    const rows = toRows([partner("CHN", 9), partner("DEU", 5), partner("PAK", 4), partner("KOR", 2), partner("KEN", 1), partner("ARE", 1)], "buys", "denim", 3);
    expect(rows.map((r) => [r.name, r.amounts[0], r.count])).toEqual([
      ["Germany", 5, 1], ["China", 9, 1], ["Rest of East Asia and Pacific", 2, 1],
      ["Pakistan", 4, 1], ["Rest of the Middle East, North Africa and Pakistan", 1, 1], ["Sub-Saharan Africa and Latin America", 1, 1],
    ]);
  });
  it("gives every buyer the color of the seller", () => {
    const rows = toRows([partner("KEN", 9), partner("PAK", 5), partner("CHL", 2)], "ships", "denim", 1);
    expect(rows.map((r) => [r.name, r.color])).toEqual([["Kenya", "denim"], ["2 other buyers", "denim"]]);
  });
  it("quotes only what a CSV file needs quoted", () => {
    expect(toCsv([["a", 1.5], ['say "hi"', "b, c"]])).toBe('a,1.5\n"say ""hi""","b, c"\n');
  });
  it("finds a country by any name people use", () => {
    const first = (typed: string) => search(countries, typed)[0]?.id;
    expect(["india", "uk", "US", "uae", "ivory", "holland", "cote d", "drc", "turkey", "RWA"].map(first)).toEqual(["IND", "GBR", "USA", "ARE", "CIV", "NLD", "CIV", "COD", "TUR", "RWA"]);
    expect(search(countries, "congo").map((c) => c.id).sort()).toEqual(["COD", "COG"]);
    expect(search(countries, "atlantis")).toEqual([]);
    expect(search(countries, " ")).toHaveLength(countries.length);
  });
  it("writes names the way a sentence needs them", () => {
    const say = (id: string) => nameInSentence(atlas.byId.get(id)!);
    expect([say("USA"), say("RWA"), say("NLD"), say("CAF")]).toEqual(["the United States", "Rwanda", "the Netherlands", "the Central African Republic"]);
    expect(say("SCG")).not.toMatch(/\(/);
    const label = (year: number, place = "KEN", side: Side = "buys") => yearLabel(year, doubtsAbout([2017, 2023, 2024], place, side));
    expect([label(2023), label(2024), label(2023, "RWA"), label(2024, "RWA")]).toEqual(["2023", "2024, not final", "2023, incomplete", "2024, incomplete"]);
    expect([label(2017, "RWA"), label(2017, "RWA", "ships")]).toEqual(["2017", "2017, incomplete"]);
    const doubts = doubtsAbout([2014, 2021, 2024], "KEN", "buys", { estimated: [2021], odd: [{ year: 2014, before: 4, after: 4 }] });
    expect([yearInSentence(2023, doubts), yearInSentence(2024, doubts)]).toEqual(["2023", "2024 (not final)"]);
    const both = doubtsAbout([2008], "ARM", "buys", { estimated: [2008], odd: [{ year: 2008, before: 5, after: 6.8 }] });
    // Only where the tonnes are far apart and the dollars are not. In dollars there is nothing to dispute.
    const angola = (unit: Unit) => yearLabel(2022, placeFacts(trade(2022), "AGO", unit).doubts);
    expect([angola("tonnes"), angola("dollars")]).toEqual(["2022, weight disputed", "2022"]);
    // Its own customs are far from both, so it is the trade that is in dispute.
    const nigeria = (unit: Unit) => yearLabel(2023, placeFacts(trade(2023), "NGA", unit).doubts);
    expect([nigeria("tonnes"), nigeria("dollars")]).toEqual(["2023, disputed", "2023, disputed"]);
    expect(yearLabel(2023, doubtsAbout([2023], "RWA", "buys", { disputed: [2023] }))).toBe("2023, incomplete");
    expect([yearLabel(2008, both), yearLabel(2008, both, 1)]).toEqual(["2008, possibly a mistake, partly estimated", "2008, possibly a mistake"]);
    expect([reasons([2014], doubts), reasons([2014, 2021], doubts), reasons([2014, 2021, 2024], doubts), reasons([], doubts)]).toEqual([
      "possibly a mistake", "possibly a mistake or partly estimated", "possibly a mistake, not final or partly estimated", "",
    ]);
    expect([missingYears("USA", "ships"), missingYears("USA", "buys"), missingYears("RWA", "buys")]).toEqual([[2024], [], [2023, 2024]]);
    expect(missingNote("PAK", "buys")).toBe("World trade records for 2024 leave out most of what the United States shipped to Pakistan.");
    expect(missingNote("RWA", "ships")).toBe(
      "World trade records for 2015 to 2024 leave out most of what Rwanda sent on to DR Congo. Rwanda’s own reports have what is missing here, and the Rwanda page uses them.",
    );
  });
  it("has a color for every country, and the last one holds the two regions in its name", () => {
    const banks = REGIONS.map((r) => [...new Set(countries.filter((c) => regionOf(c) === r).map((c) => c.region))].sort());
    expect(banks.slice(0, -1)).toEqual(REGIONS.slice(0, -1).map((r) => [r.bank]));
    expect([REGIONS.at(-1)!.name, banks.at(-1)]).toEqual(["Sub-Saharan Africa and Latin America", ["Latin America & Caribbean", "Sub-Saharan Africa"]]);
  });
});

describe("files over the network", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("finds the data from any page of a site in a subfolder", () => {
    const from = (href: string, root: string) => {
      vi.stubGlobal("document", { documentElement: { dataset: { root } } });
      vi.stubGlobal("location", { href });
      return dataAddress("flows/2015.bin");
    };
    expect(from("https://a.github.io/bale/?place=KEN", "./")).toBe("https://a.github.io/bale/data/flows/2015.bin");
    expect(from("https://a.github.io/bale/lab/", "../")).toBe("https://a.github.io/bale/data/flows/2015.bin");
    vi.stubGlobal("__DATA__", "7c1"); // the version of the files, which only a build knows
    expect(from("https://a.github.io/bale/lab/?who=KEN", "../")).toBe("https://a.github.io/bale/data/flows/2015.bin?v=7c1");
  });
  it("asks once, and again only after a failure", async () => {
    vi.stubGlobal("document", { documentElement: { dataset: {} } });
    vi.stubGlobal("location", { href: "https://a.b/" });
    const ask = vi.fn().mockResolvedValueOnce(new Response("", { status: 500 })).mockResolvedValue(new Response("7"));
    vi.stubGlobal("fetch", ask);
    await expect(once("x.json", (r) => r.json())).rejects.toThrow("500");
    expect(await Promise.all([once("x.json", (r) => r.json()), once("x.json", (r) => r.json())])).toEqual([7, 7]);
    expect(ask).toHaveBeenCalledTimes(2);
  });
});

describe("the bale's shape", () => {
  it("puts 3 to 7 wires on the longest bale, and 2 to 5 on a phone", () => {
    for (let longest = 0.02; longest < 1e7; longest *= 1.07) {
      const wires = (phone: boolean) => Math.ceil(longest / wireEvery(longest, phone) - 1e-6) - 1;
      expect(wires(false), `${longest}`).toBeGreaterThanOrEqual(2); // a wire at the very end is not drawn
      expect(wires(false), `${longest}`).toBeLessThanOrEqual(7);
      expect(wires(true), `${longest}`).toBeGreaterThanOrEqual(1);
      expect(wires(true), `${longest}`).toBeLessThanOrEqual(5);
      expect(Number(wireEvery(longest).toExponential().split("e")[0])).toBeCloseTo([1, 2, 5].find((k) => Math.abs(Number(wireEvery(longest).toExponential().split("e")[0]) - k) < 0.01)!, 6);
    }
  });
  it("draws a closed outline with wires inside it", () => {
    const { d, wires } = cloth(300, 80, 66);
    expect(d).toMatch(/^M0,3Q.*Z$/);
    expect(wires).toEqual([80, 160, 240]);
    expect(cloth(0.5, 80, 66).wires).toEqual([]);
    // On the way down from a far larger bale: no wires, and not thousands.
    expect(cloth(300, 0.06, 66)).toEqual(cloth(300, 400, 66));
  });
  it("lays folds end to end and skips empty ones", () => {
    const folds = endToEnd([{ a: 3 }, { a: 0 }, { a: 5 }], (f) => f.a, 10);
    expect(folds.map((f) => [f.x, f.width])).toEqual([[10, 3], [13, 5]]);
  });
  it("keeps every tag inside its own fold, off the wires when it can, and never with a wire along its edge", () => {
    const roll = dice(7);
    for (let n = 0; n < 2000; n++) {
      const fold = { x: roll() * 200, width: roll() * 220 };
      const wires = Array.from({ length: 5 }, (_, k) => 60 + k * 90);
      const names = [{ width: 20 + roll() * 120 }, { width: 20 }];
      const tag = placeTag(fold, wires, names);
      const toWires = (x: number, width: number) => Math.min(...wires.flatMap((w) => [Math.abs(w - x), Math.abs(w - x - width)]));
      if (!tag) {
        // The narrowest is 32 px with its white edges, and needs 4 px on both sides.
        for (let x = fold.x + 4; x + 32 <= fold.x + fold.width - 4; x += 0.5) expect(toWires(x, 32)).toBeLessThan(6.5);
        continue;
      }
      expect(toWires(tag.x, tag.width)).toBeGreaterThan(3.98);
      expect(tag.x).toBeGreaterThanOrEqual(fold.x + 3.99);
      expect(tag.x + tag.width).toBeLessThanOrEqual(fold.x + fold.width - 3.99);
      const edges = [fold.x, ...wires.filter((w) => w > fold.x && w < fold.x + fold.width), fold.x + fold.width];
      const roomy = edges.slice(1).some((e, k) => e - edges[k]! >= tag.width + 8);
      if (roomy) for (const w of wires) expect(w < tag.x || w > tag.x + tag.width).toBe(true);
    }
  });
  it("puts a year's name in the middle of its own piece, a wire or not", () => {
    const name = [{ width: 28 }]; // 40 px with its white edges
    // The wire at 300 cuts the piece from 200 to 420 into 100 and 120 px, and either would hold the name.
    expect(placeTag({ x: 200, width: 220 }, [100, 200, 300, 400], name)!.x).toBeGreaterThan(300);
    const { x, width } = placeTag({ x: 200, width: 220 }, [100, 200, 300, 400], name, true)!;
    expect(Math.abs(x + width / 2 - 310)).toBeLessThan(2);
    // In a piece without a wire it is where it always was.
    expect(placeTag({ x: 210, width: 80 }, [100, 200, 300], name, true)).toEqual(placeTag({ x: 210, width: 80 }, [100, 200, 300], name));
  });
  it("parts pieces with a gap that never has a wire in it", () => {
    const pieces = endToEnd([{ a: 200 }, { a: 220 }, { a: 100 }], (p) => p.a);
    const ends = (wires: number[]) => parted(pieces, 9, wires).map((p) => [p.x, p.x + p.width]);
    expect(ends([])).toEqual([[0, 191], [200, 411], [420, 520]]);
    expect(ends([100, 300])).toEqual(ends([]));
    // A wire near either end of the gap, or just past it, has 4 px of cloth on both sides.
    for (let wire = 180; wire <= 210; wire += 0.5) {
      const [[, end], [start]] = ends([wire]) as [[number, number], [number, number]];
      expect(start - end).toBeCloseTo(9, 6);
      expect(wire <= end - 4 + 1e-6 || wire >= start + 4 - 1e-6, `${wire}`).toBe(true);
      expect(Math.abs(end - 191), `${wire}`).toBeLessThanOrEqual(8.5);
    }
    // Thin pieces keep at least half of themselves, wire or not.
    for (const p of parted(endToEnd([{ a: 6 }, { a: 5 }, { a: 80 }], (q) => q.a), 9, [6, 11])) expect(p.width).toBeGreaterThanOrEqual(2.5);
    expect(parted(pieces, 2).map((p) => p.width)).toEqual([198, 218, 100]);
  });
  it("wraps words into a box, or says that they do not fit", () => {
    const widthOf = (t: string) => t.length * 10;
    expect(wrap("Goes to other countries", 130, widthOf)).toEqual(["Goes to other", "countries"]);
    expect(wrap("Not shipped", 200, widthOf)).toEqual(["Not shipped"]);
    expect(wrap("Not shipped", 60, widthOf)).toBeUndefined();
  });
});

describe("the ball", () => {
  const kigali = { lat: -1.95, lon: 30.06 };
  it("turns any place to the front and back again", () => {
    const m = turnTo(kigali);
    apply(m, onBall(kigali)).forEach((v, k) => expect(v).toBeCloseTo([0, 0, 1][k]!, 9));
    const p = onBall({ lat: 40, lon: -100 });
    undo(m, apply(m, p)).forEach((v, k) => expect(v).toBeCloseTo(p[k]!, 9));
    expect(whereIs(onBall(kigali)).lon).toBeCloseTo(30.06, 6);
  });
  it("takes the short way round", () => {
    expect(between({ lat: 0, lon: 170 }, { lat: 10, lon: -170 }, 0.5)).toEqual({ lat: 5, lon: 180 });
    expect(inReach({ lat: 80, lon: 190 })).toEqual({ lat: 55, lon: -170 });
  });
  const ends = (...ids: string[]) => ids.map((id) => ({ at: onBall(atlas.byId.get(id)!), weight: 1 }));
  it("keeps the picked place well inside the globe", () => {
    for (const c of countries) {
      const at = onBall(c);
      for (const trade of [ends("CHN"), ends("DEU", "POL", "ITA")]) {
        const { near, ...middle } = bestLook(at, trade);
        expect(Math.sin(angle(onBall(middle), at)) * near, c.id).toBeLessThan(0.72);
      }
    }
  });
  it("comes nearer for a place that trades with its neighbors, and only then", () => {
    const at = onBall(atlas.byId.get("AUT")!);
    const look = bestLook(at, ends("HUN", "DEU", "ITA", "ROU"));
    expect(look.near).toBeGreaterThan(3);
    expect(look.near).toBeLessThanOrEqual(4);
    for (const e of ends("HUN", "DEU", "ITA")) expect(Math.sin(angle(onBall(look), e.at)) * look.near).toBeLessThan(0.7);
    expect(bestLook(at, ends("HUN", "CHN", "USA", "KEN")).near).toBe(1);
    // One neighbor with nearly all of the trade is enough, whoever else there is.
    const rwanda = [{ at: ends("COD")[0]!.at, weight: 82 }, ...ends("CAN", "GBR", "ETH").map((e) => ({ ...e, weight: 6 }))];
    expect(bestLook(onBall(atlas.byId.get("RWA")!), rwanda).near).toBe(4);
    expect(bestLook(undefined, ends("HUN", "DEU")).near).toBe(1);
    expect(bestLook(at, []).near).toBe(1);
  });
});

describe("routes", () => {
  const [a, b] = [onBall({ lat: 0, lon: -40 }), onBall({ lat: 0, lon: 40 })];
  const front = turnTo({ lat: 0, lon: 0 });

  it("rises by its length, up to 0.30 of the radius", () => {
    expect([lift(0.5), lift(3)]).toEqual([0.11, 0.3]);
    const points = arc(a, b);
    const high = Math.max(...Array.from({ length: points.length / 3 }, (_, n) => Math.hypot(points[n * 3]!, points[n * 3 + 1]!, points[n * 3 + 2]!)));
    expect(high).toBeCloseTo(1 + lift(angle(a, b)), 4);
    expect(arc(a, a)).toHaveLength(0);
  });
  it("is as wide as the square root of its amount, on one scale", () => {
    const scale = { amount: 400, width: 12 };
    expect([400, 100, 0].map((x) => widthOf(x, scale, 1))).toEqual([12, 6, LEAST]);
    expect(widthOf(400, scale, 0.5)).toBe(6);
  });
  it("knows which ends can be seen", () => {
    expect(seen(arc(a, b), front, 200)).toMatchObject({ leaves: true, arrives: true });
    expect(seen(arc(onBall({ lat: 0, lon: 178 }), onBall({ lat: 5, lon: 181 })), front, 200).line).toEqual([]);
    // Four times nearer, the globe's edge is 14 degrees from its middle, so both are out of sight.
    expect(seen(arc(a, b), front, 200, 800).line).toEqual([]);
  });
  it("starts a route from the far side at the globe's edge, and ends one that goes there at it", () => {
    const behind = onBall({ lat: 10, lon: 170 });
    const [from, to] = [seen(arc(behind, b), front, 200), seen(arc(b, behind), front, 200)];
    expect([from.leaves, from.arrives, to.leaves, to.arrives]).toEqual([false, true, true, false]);
    expect(Math.hypot(from.line[0]!, from.line[1]!)).toBeCloseTo(200, 1);
    expect(Math.hypot(to.line.at(-2)!, to.line.at(-1)!)).toBeCloseTo(200, 1);
    for (const { line } of [from, to]) for (let n = 0; n < line.length; n += 2) expect(Math.hypot(line[n]!, line[n + 1]!)).toBeLessThan(200.001);
  });
  it("stops short of the buyer, with a head and no line in front of it", () => {
    const line: Line = [0, 0, 50, 0, 100, 0];
    const { head, lines, width } = finish(line, { width: 6, short: 15 });
    expect(head!.slice(0, 2)).toEqual([85, 0]);
    expect(width).toBe(6);
    expect(Math.max(...lines[0]!.filter((_, n) => n % 2 === 0))).toBeLessThan(85);
    expect(finish(line, { width: 6, short: 15, dashed: true }).lines.length).toBeGreaterThan(3);
    expect(finish([], { width: 6, short: 15 }).head).toBeUndefined();
  });
  it("cuts dashes of one length, with the last one cut off at the end", () => {
    const cut = dashes([0, 0, 40, 0], 9, 6);
    expect(cut.map((l) => [Math.min(l[0]!, l.at(-2)!), Math.max(l[0]!, l.at(-2)!)].map(Math.round))).toEqual([[0, 9], [15, 24], [30, 39]]);
  });
  it("moves arrows apart around a shared buyer, and leaves lonely ones alone", () => {
    const from = (degrees: number): Line => Array.from({ length: 21 }, (_, n) => 1 - n / 20).flatMap((t) => [200 * t * Math.cos((degrees * Math.PI) / 180), 200 * t * Math.sin((degrees * Math.PI) / 180)]);
    const apart = spread([{ line: from(10), width: 6 }, { line: from(12), width: 6 }, { line: from(180), width: 6 }], 15);
    const way = (l: Line) => {
      let n = l.length - 4;
      while (Math.hypot(l[n]!, l[n + 1]!) < 30) n -= 2;
      return (Math.atan2(l[n + 1]!, l[n]!) * 180) / Math.PI;
    };
    expect(way(apart[1]!) - way(apart[0]!)).toBeGreaterThan(20);
    expect(apart[2]).toEqual(from(180));
    for (const [n, l] of apart.entries()) {
      l.slice(-2).forEach((v) => expect(v).toBeCloseTo(0, 9)); // still at the buyer
      expect(l[0]).toBeCloseTo(from([10, 12, 180][n]!)[0]!, 6); // and still from the seller
    }
  });
  it("grows an arrowhead by the same on every side", () => {
    const big = grow([10, 0, 0, 6, 0, -6]);
    expect(big[2]).toBeCloseTo(-1, 6); // the flat back moves by exactly 1 px
    expect(big[0]).toBeGreaterThan(11);
  });
});

describe("names on the globe", () => {
  const name = (id: string, x: number, y: number, more: Partial<Name> = {}): Name => ({ id, x, y, width: 60, height: 22, arrow: [0, 1], ...more });
  const around = { arrows: [], ends: [], nameless: [], blocked: [], frame: { x: -300, y: -300, width: 600, height: 600 }, radius: 230, most: 5 };
  const touching = (a: { x: number; y: number; width: number; height: number }, b: typeof a) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("never lets two touch, or leave the drawing", () => {
    const roll = dice(11);
    for (let round = 0; round < 200; round++) {
      const names = Array.from({ length: 12 }, (_, n) => name(String(n), roll() * 500 - 250, roll() * 500 - 250, n ? {} : { most: Infinity }));
      const placed = placeNames(names, around);
      expect(placed[0]!.id).toBe("0"); // the one that may cost anything always shows
      placed.forEach((a, n) => {
        placed.slice(n + 1).forEach((b) => expect(touching(a, b)).toBe(false));
        expect(a.x >= -300 && a.x + a.width <= 300 && a.y >= -300 && a.y + a.height <= 300).toBe(true);
      });
    }
  });
  it("makes way for a neighbor when that leaves room for both", () => {
    expect(placeNames([name("a", 0, 0), name("b", 0, 26), name("c", 0, -26)], around)).toHaveLength(3);
  });
  it("drops the smaller one when there is no room", () => {
    const tight = { ...around, frame: { x: -35, y: -40, width: 70, height: 42 } };
    expect(placeNames([name("large", 0, 0), name("small", 2, 0)], tight).map((p) => p.id)).toEqual(["large"]);
  });
  it("stays off arrows and off the rings of other places", () => {
    const arrow = { lines: [[0, 0, 0, 200]], width: 6, from: "a", to: "z" };
    const [a] = placeNames([name("a", 0, 0)], { ...around, arrows: [arrow], ends: [{ id: "a", x: 0, y: 0 }] });
    expect(a!.y).toBeLessThan(0);
    const ring = { id: "b", x: -40, y: -30, width: 80, height: 24 };
    expect(touching(placeNames([name("a", 0, 0)], { ...around, arrows: [arrow], blocked: [ring] })[0]!, ring)).toBe(false);
  });
  it("covers arrows only with a name that has to be there", () => {
    const across = (y: number): Line => Array.from({ length: 41 }, (_, n) => [n * 10 - 200, y]).flat();
    const under = { lines: Array.from({ length: 12 }, (_, n) => across(n * 12 - 66)), width: 6, from: "a", to: "z" };
    const shows = (arrow: typeof under, more = {}) => [5, MISTAKEN, Infinity].map((most) => placeNames([name("a", 0, 0, { most })], { ...around, arrows: [arrow], ...more }).length);
    expect(shows(under)).toEqual([0, 1, 1]);
  });
  it("stays off the arrows of other places, and would sooner be left out", () => {
    // Its dot is the only free spot beside a wide arrow, and the next two are on it.
    const across = (y: number): Line => Array.from({ length: 61 }, (_, n) => [n * 10 - 300, y]).flat();
    const theirs = { lines: [across(-22), across(22)], width: 12, from: "b", to: "z" };
    const [free] = placeNames([name("a", 0, 0)], { ...around, arrows: [theirs] });
    expect([free!.x, free!.y]).toEqual([9, -11]); // to the right, between the two
    const close = { ...theirs, lines: [across(-8), across(8)] };
    const shows = (more: Partial<Name>, world = false) => placeNames([name("a", 0, 0, more)], { ...around, arrows: [close], world, frame: { x: -80, y: -24, width: 160, height: 48 } }).length;
    expect([shows({}), shows({ most: MISTAKEN }), shows({ most: Infinity })]).toEqual([0, 1, 1]);
    // The world is all arrows, and there nobody would think that a name is an arrow's.
    expect(shows({ most: MISTAKEN }, true)).toBe(1);
    // Behind the globe there is no dot to say whose name it is.
    const out = { lines: [Array.from({ length: 60 }, (_, n) => [200 + n, 0]).flat()], width: 160, from: "b", to: "z" };
    const [ours, needed] = [{ hidden: true, arrow: [-1, 0] as [number, number] }, { hidden: true, arrow: [-1, 0] as [number, number], most: MISTAKEN }];
    for (const more of [ours, needed]) expect(placeNames([name("a", 230, 0, more)], { ...around, arrows: [out] })).toEqual([]);
  });
  it("leaves out even that one where it would name another place, unless their dots touch or it is the black country's", () => {
    const tight = { ...around, frame: { x: -35, y: -40, width: 70, height: 42 } };
    const a = name("a", 0, 0, { most: MISTAKEN });
    const beside = [{ id: "b", x: 12, y: -30 }];
    expect(placeNames([a], { ...tight, nameless: beside })).toEqual([]);
    expect(placeNames([a], { ...tight, nameless: [{ id: "b", x: 2, y: 0 }] })).toHaveLength(1);
    expect(placeNames([{ ...a, most: Infinity }], { ...tight, nameless: beside })).toHaveLength(1);
  });
  it("never puts a name beside the dot of another place, with or without a name", () => {
    const away = (at: { x: number; y: number; width: number; height: number }, x: number, y: number) =>
      Math.hypot(Math.max(at.x - x, 0, x - at.x - at.width), Math.max(at.y - y, 0, y - at.y - at.height));
    for (let turn = 0; turn < 360; turn += 15) {
      for (const far of [10, 14, 25, 40]) {
        const [x, y] = [far * Math.cos((turn * Math.PI) / 180), far * Math.sin((turn * Math.PI) / 180)];
        // Lines on the far side of the first dot tempt its name towards the second.
        const lines = [-20, -10, 0, 10, 20].map((k) => ({ width: 3, from: "a", to: "b", lines: [Array.from({ length: 40 }, (_, n) => (n % 2 ? -y : -x) * (n / 10) + k)] }));
        const [a, b] = [name("a", 0, 0), name("b", x, y)];
        for (const [names, nameless] of [[[a, b], []], [[a], [b]]]) {
          const placed = placeNames(names!, { ...around, arrows: lines, nameless: nameless!, most: MISTAKEN });
          for (const p of placed) {
            const [own, other] = p.id === "a" ? [a, b] : [b, a];
            expect(away(p, own.x, own.y), `${p.id} at ${turn} degrees, ${far} px`).toBeLessThan(away(p, other.x, other.y));
          }
          expect(placed.map((p) => p.id)).toContain("a");
        }
      }
    }
  });
  it("writes a name outside the globe when its place is behind it", () => {
    for (let turn = 0; turn < 360; turn += 5) {
      const [x, y] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
      const [at] = placeNames([name("a", 230 * x, 230 * y, { arrow: [-x, -y], hidden: true })], around);
      const nearest = Math.hypot(Math.max(at!.x, 0, -at!.x - at!.width), Math.max(at!.y, 0, -at!.y - at!.height));
      expect(nearest, `${turn} degrees`).toBeGreaterThanOrEqual(230);
    }
  });
});

const land = toLand(read<Topology>("world.json"));

describe("the picture", () => {
  const route = (from: string, to: string, amount: number): Route => ({ id: from, from, to, amount, color: "tarp" });
  const list = [route("CHN", "RWA", 60), route("BEL", "RWA", 25), route("USA", "RWA", 15)];
  const scale = { amount: 100, width: 15.5 };
  const ready = (width: number, height: number, focus = "RWA", near = 1) => {
    const labels = [{ id: "RWA", width: 66 }, ...list.map((r) => ({ id: r.id, width: 50 }))];
    return makeReady({ countries: atlas.byId, routes: list, widths: widthsOf(list, scale, boldOf(width, height)), focus, labels, shapes: land.shapes, ball: radiusOf(width, height) * near });
  };
  const look = (width: number, height: number, near = 1) => draw(ready(width, height, "RWA", near), { middle: { lat: 5, lon: 40, near }, width, height, part: 1 }, new Map());
  /** What the front page shows of a place, or of the world. */
  const shown = (id: string, year: number, unit: Unit = "tonnes", side?: Side) => {
    const t = trade(year);
    return id === WORLD ? worldOnGlobe(atlas, worldFacts(t, unit), false) : placeOnGlobe(atlas, placeFacts(t, id, unit, side), false);
  };
  /** Its picture, with every name 60 px wide. */
  const pictureOf = (id: string, width: number, height: number, turned = 0) => {
    const { routes, names, scale } = shown(id, 2023);
    const at = (c: string) => onBall(atlas.byId.get(c)!);
    const middle = bestLook(at(id), routes.map((r) => ({ at: at(r.from === id ? r.to : r.from), weight: r.amount })));
    const labels = [{ id, width: 60 }, ...names.map((n) => ({ ...n, width: 60 }))];
    const things = makeReady({ countries: atlas.byId, routes, widths: widthsOf(routes, scale, boldOf(width, height)), focus: id, labels, shapes: land.shapes, ball: radiusOf(width, height) * middle.near });
    return draw(things, { middle: { ...middle, lon: middle.lon + turned }, width, height, part: 1 }, new Map());
  };
  const all = countries.map((c) => ({ id: c.id, shape: c.shape, at: onBall(c) }));

  it.each([[624, 538, 5], [375, 310, 4], [410, 410, 4], [1108, 820, 5.8]])("fits its box at %i x %i", (width, height, dot) => {
    const { arrows, names, dots } = look(width, height);
    expect(arrows).toHaveLength(3);
    for (const { lines, head } of arrows)
      for (const line of [...lines, head ?? []])
        line.forEach((v, n) => expect(Math.abs(v)).toBeLessThanOrEqual((n % 2 ? height : width) / 2));
    expect(names.map((n) => n.id).slice(0, 2)).toEqual(["RWA", "CHN"]);
    // Rwanda, and the two suppliers that can be seen. The third is behind the globe.
    const inked = dots.filter((d) => d.fill === "ink");
    expect(inked.map((d) => d.id)).toEqual(["RWA", "CHN", "BEL"]);
    expect(inked[0]!.r).toBeCloseTo(dot, 1);
    expect(arrows.map((a) => [a.id, a.under])).toEqual([["CHN", false], ["BEL", false], ["USA", true]]);
  });
  it("puts an arrow's numbers beside it, not over it", () => {
    const [covers, far]: [number[], number[]] = [[], []];
    let named = 0;
    for (const [width, height, wide] of [[624, 538, 236], [375, 310, 212]] as const)
      for (const id of ["RWA", "KEN", "PAK", "USA", "DEU", "CHL", "IND"]) {
        const picture = pictureOf(id, width, height);
        for (const arrow of picture.arrows) {
          const points = arrow.lines.flatMap((line) => line.flatMap((x, n) => (n % 2 ? [] : [[x, line[n + 1]!] as const])));
          for (const part of [0.25, 0.5, 0.75]) {
            const [x, y] = points[Math.floor(points.length * part)]!;
            const box = aside(arrow.id, { x, y }, { width: wide, height: 50 }, { width, height }, picture);
            expect([box.x >= -width / 2, box.y >= -height / 2, box.x + wide <= width / 2, box.y + 50 <= height / 2]).toEqual([true, true, true, true]);
            const inside = (px: number, py: number) => px > box.x && px < box.x + wide && py > box.y && py < box.y + 50;
            expect(inside(x, y), `${id} ${arrow.id}`).toBe(false); // never over the pointer
            covers.push(points.filter(([px, py]) => inside(px, py)).length / points.length);
            far.push(Math.hypot(Math.max(box.x - x, 0, x - box.x - wide), Math.max(box.y - y, 0, y - box.y - 50)));
            named += Number(picture.names.some((n) => [arrow.from, arrow.to].includes(n.id) && n.x < box.x + wide && box.x < n.x + n.width && n.y < box.y + 50 && box.y < n.y + n.height));
          }
        }
      }
    far.sort((a, b) => a - b);
    expect(far[far.length >> 1]).toBeLessThan(20);
    expect(far[Math.floor(far.length * 0.95)]).toBeLessThan(150);
    expect(covers.length).toBeGreaterThan(300);
    expect(Math.max(...covers)).toBeLessThan(0.05);
    expect(named).toBe(0);
  });
  it("draws the samples in the key as wide as arrows of that size, and none so thin that smaller ones look the same", () => {
    for (const bold of [0.5, 1, 1.4])
      for (const scale of [{ amount: 100, width: 15.5 }, { amount: 35_932, width: 15.5 }, { amount: 412_000, width: 5.6 }, scaleBy(list)]) {
        const wide = (amount: number) => widthsOf([route("CHN", "RWA", amount)], scale, bold)["CHN"];
        const samples = samplesOf(scale, bold);
        expect(samples.map((s) => s.width)).toEqual(samples.map((s) => wide(s.amount)));
        expect(samples.every((s) => s.width > LEAST && s.amount <= scale.amount)).toBe(true);
        expect(samples[0]!.amount).toBeGreaterThan(samples[1]?.amount ?? 0);
      }
    expect(samplesOf(scaleBy([]), 1)).toEqual([]);
  });
  it("has one scale for all the years of a place, so that a thicker arrow always means more", () => {
    const years = [2003, 2015, 2016, 2017, 2022, 2024];
    for (const unit of ["tonnes", "dollars"] as const)
      for (const [id, side] of [["RWA", "buys"], ["RWA", "ships"], ["KEN", "buys"], ["USA", "ships"], [WORLD, undefined]] as const) {
        const drawn = years.map((year) => shown(id, year, unit, side));
        const keys = drawn.map((d) => samplesOf(d.scale, 1));
        for (const key of keys) expect(key, id).toEqual(keys[0]);
        // The amount that a square of the width stands for. The thinnest are all as thin as can be seen.
        const each = drawn.flatMap(({ routes, scale }) => routes.map((r) => [r.amount, widthsOf(routes, scale, 1)[r.id]!] as const)).filter(([, width]) => width > LEAST);
        const stands = each.map(([amount, width]) => amount / width ** 2);
        expect(each.length, id).toBeGreaterThan(years.length);
        expect(Math.max(...stands) / Math.min(...stands), id).toBeCloseTo(1, 6);
      }
  });
  it("draws China's arrow to Rwanda by its tonnes in every year", () => {
    const years = [2015, 2016, 2017, 2022];
    const china = years.map((year) => {
      const { routes, scale } = shown("RWA", year);
      return { amount: routes.find((r) => r.id === "CHN")!.amount, width: widthsOf(routes, scale, 1)["CHN"]! };
    });
    const order = (by: "amount" | "width") => years.toSorted((a, b) => china[years.indexOf(a)]![by] - china[years.indexOf(b)]![by]);
    expect(order("width")).toEqual(order("amount"));
  });
  it("puts a dot on places too small to have a shape, and on no others", () => {
    const dot = (id: string) => ready(624, 538, id).focus!.dot;
    expect(["TUV", "RWA", "RUS"].map(dot)).toEqual([true, true, false]);
  });
  it("lets nothing of a nearer globe show outside its edge", () => {
    const { arrows, dots, radius, ball } = look(624, 538, 2);
    expect(ball).toBe(radius * 2);
    expect(dots.every((d) => Math.hypot(d.x, d.y) <= radius)).toBe(true);
    // China is on this side of the globe, but too far out for it.
    expect(arrows.map((a) => [a.id, a.under])).toEqual([["CHN", true], ["BEL", true], ["USA", true]]);
  });
  it("writes every name whole, and the name of a place behind the globe outside it", () => {
    let hidden = 0;
    for (const [width, height] of [[624, 538], [375, 310]] as const)
      for (const id of ["RWA", "KEN", "USA", "COD"])
        for (let turned = 0; turned < 360; turned += 40) {
          const { names, turn, radius, ball } = pictureOf(id, width, height, turned);
          for (const n of names) {
            const here = `${n.id} for ${id}, turned by ${turned}`;
            expect(Math.abs(n.x + n.width / 2) + n.width / 2, here).toBeLessThanOrEqual(width / 2);
            expect(Math.abs(n.y + n.height / 2) + n.height / 2, here).toBeLessThanOrEqual(height / 2);
            const [x, y, z] = apply(turn, onBall(atlas.byId.get(n.id)!));
            if (z > 0.02 && Math.hypot(x, y) * ball < radius) continue;
            hidden++;
            expect(Math.hypot(Math.max(n.x, 0, -n.x - n.width), Math.max(n.y, 0, -n.y - n.height)), here).toBeGreaterThanOrEqual(radius);
          }
        }
    expect(hidden).toBeGreaterThan(50);
  });
  it("writes the name of an island in the sea, and not across the continent beside it", () => {
    const islands = ["MDG", "LKA", "JPN", "TWN", "PHL"];
    const right = countries.flatMap((c) =>
      pictureOf(c.id, 624, 538).names.flatMap((n) => {
        const dot = islands.includes(n.id) && !n.hidden && n.id !== c.id && pictureOf(c.id, 624, 538).dots.find((d) => d.id === n.id);
        return dot ? [n.x + n.width / 2 > dot.x] : [];
      }),
    );
    expect(right.length).toBeGreaterThan(20);
    expect(right.filter(Boolean).length / right.length).toBeGreaterThan(0.75); // it was 0.61 before they had a side
  });
  it("lights up all the arrows of a region that is pointed at in the world's bale", () => {
    const color = "tarp";
    const { arrows } = draw(ready(624, 538), { middle: { lat: 5, lon: 40 }, width: 624, height: 538, part: 1, marked: color }, new Map());
    expect(arrows.map((a) => a.faded)).toEqual(arrows.map((a) => a.color !== color));
  });

  it("finds the arrow that is under a mouse or a finger, and a country only where its dot or its name is", () => {
    let found = 0;
    for (const [width, height, by, near] of [[624, 538, "mouse", 4], [375, 310, "touch", 10]] as const)
      for (const id of ["RWA", "KEN", "USA", "COD"]) {
        const picture = pictureOf(id, width, height);
        for (const { lines, head } of picture.arrows)
          for (const line of [...lines, head!])
            for (let n = 0; n < line.length; n += 2) {
              const [x, y] = [line[n]!, line[n + 1]!];
              const what = pick(x, y, by, picture, all, land.shapes)!;
              const here = `${what.id} at ${Math.round(x)}, ${Math.round(y)} for ${id}`;
              if (what.kind === "arrow") {
                found++;
                expect(fromArrow(x, y, picture.arrows.find((a) => a.id === what.id)!), here).toBeLessThan(0.01);
                continue;
              }
              const name = picture.names.find((m) => m.id === what.id);
              const inName = name && Math.abs(x - name.x - name.width / 2) <= name.width / 2 + 3 && Math.abs(y - name.y - name.height / 2) <= name.height / 2 + 3;
              const byDot = picture.dots.some((d) => d.id === what.id && Math.hypot(d.x - x, d.y - y) <= d.r + near);
              expect(inName || byDot, here).toBe(true);
            }
      }
    expect(found).toBeGreaterThan(1000);
  });
  it("gives a thin arrow 10 px for a mouse and 24 for a finger, and of two arrows takes the nearer one", () => {
    const thin = (id: string, line: Line) => ({ id, from: "CHN", to: "RWA", color: "tarp" as const, faded: false, dashed: false, under: false, lines: [line], width: 1.5 });
    const picture = { ...look(624, 538), dots: [], names: [], arrows: [thin("across", [-200, 0, 200, 0]), thin("down", [0, -200, 0, 200])] };
    const at = (x: number, y: number, by: "mouse" | "touch") => pick(x, y, by, picture, [])?.id;
    expect([at(100, 4.9, "mouse"), at(100, -4.9, "mouse"), at(100, 5.1, "mouse")]).toEqual(["across", "across", undefined]);
    expect([at(100, 11.9, "touch"), at(100, 12.1, "touch")]).toEqual(["across", undefined]);
    expect([at(4, 3, "mouse"), at(3, 4, "mouse"), at(-11, 8, "touch"), at(8, -11, "touch")]).toEqual(["across", "down", "across", "down"]);
  });
  it("finds the nearest trading country within 24 px of a finger", () => {
    const { turn, radius, ball } = look(624, 538);
    const picture: Picture = { turn, radius, ball, arrows: [], dots: [], names: [] };
    const places = all.filter((p) => p.id === "CHN" || p.id === "BEL");
    const [x, y] = apply(turn, onBall(atlas.byId.get("BEL")!)).map((v, k) => (k === 1 ? -v : v) * radius) as [number, number];
    expect(pick(x + REACH - 1, y, "touch", picture, places)).toEqual({ kind: "place", id: "BEL" });
    expect(pick(x - REACH - 2, y, "touch", picture, places)).toBeUndefined();
    const names = [{ id: "CHN", x: x - 5, y: y - 5, width: 50, height: 22, spot: 0 }];
    expect(pick(x, y, "mouse", { ...picture, names }, places)).toEqual({ kind: "place", id: "CHN" }); // a name on top is what was meant
    // Twice as near, Belgium is outside the edge, and what is at that spot now is halfway to it.
    expect(pick(x, y, "touch", { ...picture, ball: 2 * radius }, places)).toBeUndefined();
  });
});

describe("the map", () => {
  it("knows which country a spot is in", () => {
    const at = (lat: number, lon: number) => shapeAt(land.shapes, { lat, lon });
    const own = (id: string) => atlas.byId.get(id)!.shape;
    expect(at(-1.95, 30.06)).toBe(own("RWA"));
    expect(at(-23.7, 133.9)).toBe(own("AUS"));
    expect(at(-29.6, 28.2)).toBe(own("LSO")); // a hole in South Africa
    expect(at(66, 180)).toBe(own("RUS")); // across the 180th meridian
    expect(at(-80, 0)).toBe("010"); // Antarctica, which goes all the way round
    expect(at(0, -30)).toBeUndefined(); // the Atlantic
  });
  it("has each country once, on a ball of radius 1", () => {
    const ids = land.shapes.map((s) => s.id).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
    for (let n = 0; n < land.points.length; n += 3) {
      if (Math.abs(Math.hypot(land.points[n]!, land.points[n + 1]!, land.points[n + 2]!) - 1) > 1e-4) throw new Error(`Point ${n / 3} is off the ball`);
    }
    expect(sum(land.shapes.map((s) => s.count))).toBe(land.faces.length);
  });
  it("covers as much of the ball as the world has land", () => {
    const corner = (n: number) => land.points.subarray(land.faces[n]! * 3, land.faces[n]! * 3 + 3);
    let area = 0;
    for (let n = 0; n < land.faces.length; n += 3) {
      const [p, q, r] = [corner(n), corner(n + 1), corner(n + 2)];
      const [ux, uy, uz] = [q[0]! - p[0]!, q[1]! - p[1]!, q[2]! - p[2]!];
      const [vx, vy, vz] = [r[0]! - p[0]!, r[1]! - p[1]!, r[2]! - p[2]!];
      area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    expect(area / (4 * Math.PI)).toBeCloseTo(0.29, 1); // the oceans are the other 71%
  });
  it("has an outline for nearly every place that trades", () => {
    const drawn = new Set(land.shapes.map((s) => s.id));
    const without = countries.filter((c) => !c.shape || !drawn.has(c.shape)).map((c) => c.id);
    expect(without.length, without.join()).toBeLessThan(15);
    expect(without).not.toContain("RWA");
  });
});

it("ends its years where the data does", () => {
  expect([atlas.yearly.years[0], atlas.yearly.years.at(-1)]).toEqual([1995, LAST_YEAR]);
});
