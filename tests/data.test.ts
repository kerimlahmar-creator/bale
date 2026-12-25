import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IMPOSSIBLE, judgeWeights, nameOf, repairWeights, UNUSUAL, weightedMedian } from "../src/data/clean.ts";
import { decodeFlows, encodeFlows, type Country, type DutyRecord, type Yearly } from "../src/data/format.ts";
import { believable, gapOf } from "../src/data/own.ts";
import { members } from "../src/model/eu.ts";
import { rowsOf } from "../scripts/csv.ts";
import { readFlows, readLate, readReported, readSides } from "../scripts/flows.ts";

const countries: Country[] = JSON.parse(readFileSync("public/data/countries.json", "utf8"));
const year = (y: number) => {
  const file = readFileSync(`public/data/flows/${y}.bin`);
  return decodeFlows(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
};
const raw = readFileSync("data/used-clothing-flows.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));

describe("the site's data files", () => {
  it.each([1995, 2004, 2015, 2024])("%i holds every dollar in BACI", (y) => {
    const expected = raw.filter((r) => r[0] === String(y)).reduce((sum, r) => sum + Number(r[3]), 0);
    const got = year(y).value.reduce((sum, v) => sum + v, 0);
    expect(got / expected).toBeCloseTo(1, 5);
  });

  it("has no flow from a country to itself and no missing weight", () => {
    const f = year(2015);
    f.from.forEach((from, n) => {
      expect(from).not.toBe(f.to[n]);
      expect(f.tonnes[n]).toBeGreaterThan(0);
    });
  });

  it("knows who reported: every flow in BACI needs a report from at least one side", () => {
    const silent = new Map(countries.map((c) => [c.id, new Set(c.unreported)]));
    const alone = readFlows().filter((f) => silent.get(f.from)!.has(f.year) && silent.get(f.to)!.has(f.year));
    expect(alone).toEqual([]);
    expect(countries.find((c) => c.id === "RUS")!.unreported).toEqual([1995, 2022, 2023, 2024]);
    expect(countries.find((c) => c.id === "USA")!.unreported).toBeUndefined();
  });

  it("puts countries where they are", () => {
    const at = (id: string) => countries.find((c) => c.id === id)!;
    expect(at("RUS").lon).toBeGreaterThan(60);
    expect(at("RUS").lon).toBeLessThan(130);
    expect(Math.abs(at("FJI").lon)).toBeGreaterThan(170);
    expect(at("RWA").lat).toBeCloseTo(-2, 0);
    for (const c of countries) {
      expect(Math.abs(c.lat), c.id).toBeLessThanOrEqual(90);
      expect(Math.abs(c.lon), c.id).toBeLessThanOrEqual(180);
      expect(c.region, c.id).not.toBe("Other");
    }
  });
});

describe("repairing weights", () => {
  // Ten buyers pay A $1 a kilo every year from 2000 to 2006, which makes that the normal price.
  const flow = (year: number, to: string, value: number, tonnes: number, from = "A") => ({ year, from, to, value, tonnes });
  const years = [2000, 2001, 2002, 2003, 2004, 2005, 2006];
  const normal = years.flatMap((y) => Array.from({ length: 10 }, (_, n) => flow(y, `buyer ${n}`, 100 + n, 100 + n)));
  type Flow = ReturnType<typeof flow>;
  const replaced = (...extra: Flow[]) => repairWeights([...normal, ...extra], new Set()).filter((f) => f.replaced);
  /** The same when no customs office is behind any weight in `extra`. */
  const unbacked = (...extra: Flow[]) => repairWeights([...normal, ...extra], new Set(extra.map(nameOf))).filter((f) => f.replaced);
  const faults = (...extra: Flow[]) => judgeWeights([...normal, ...extra]).slice(normal.length).map((f) => f.fault);

  it("leaves believable weights alone", () => {
    expect(replaced()).toEqual([]);
  });

  it("replaces a weight that is missing or makes the price impossibly low, and keeps the dollars", () => {
    const bad = replaced(flow(2000, "X", 100, 100 * IMPOSSIBLE * 2), flow(2000, "Y", 100, 0));
    expect(bad).toHaveLength(2);
    for (const f of bad) {
      expect(f.value).toBe(100);
      expect(f.tonnes).toBeCloseTo(100, 6);
    }
  });

  it("draws the lines where section 2 of docs/MODEL.md does: at 8 times, and at 4 times what is usual on a route", () => {
    expect(faults(flow(2000, "X", 100, 790), flow(2000, "Y", 100, 810))).toEqual([null, "impossible"]);
    expect(faults(flow(2000, "X", 79, 10), flow(2000, "Y", 81, 10))).toEqual([null, "odd"]);
    const usual = years.slice(0, 6).map((y) => flow(y, "Z", 100, 100));
    expect(faults(...usual, flow(2006, "Z", 390, 100)).at(-1)).toBe(null);
    expect(faults(...usual, flow(2006, "Z", 410, 100)).at(-1)).toBe("odd");
  });

  it("keeps a weight that makes clothes look dear, unless no customs office is behind it", () => {
    const dear = flow(2000, "X", 10 * IMPOSSIBLE * 2, 10);
    expect(faults(dear)).toEqual(["odd"]);
    expect(replaced(dear)).toEqual([]);
    expect(unbacked(dear)[0]!.tonnes).toBeCloseTo(10 * IMPOSSIBLE * 2, 6);
    // A weight that isn't odd needs nobody behind it.
    expect(unbacked(flow(2000, "X", 20, 10))).toEqual([]);
  });

  it("finds nothing odd about a route that is dear every year", () => {
    const vintage = years.map((y) => flow(y, "Z", 120, 10, "B"));
    expect(faults(...vintage)).toEqual(years.map(() => null));
    expect(faults(...vintage.slice(0, 4)), "four years are too few").toEqual(["odd", "odd", "odd", "odd"]);
  });

  it("compares a route with its own other years once it has five", () => {
    // B sells to Z at $1.50 a kilo. In the last year the weight makes that $7: possible for the world, not for this route.
    const usual = years.slice(0, 5).map((y) => flow(y, "Z", 150, 100, "B"));
    const odd = flow(2006, "Z", 210, 30, "B");
    expect(odd.value / odd.tonnes).toBeLessThan(IMPOSSIBLE);
    expect(odd.value / odd.tonnes / 1.5).toBeGreaterThan(UNUSUAL);
    expect(faults(...usual, odd).at(-1)).toBe("odd");
    expect(replaced(...usual, odd)).toEqual([]);
    expect(unbacked(...usual, odd)).toEqual([{ ...odd, tonnes: expect.closeTo(140, 6), replaced: true }]);
    expect(faults(...usual.slice(0, 3), odd).at(-1), "four years are too few").toBe(null);
    // Too cheap for the route counts as well.
    expect(faults(...usual, flow(2006, "Z", 35, 100, "B")).at(-1)).toBe("odd");
    // The route's own price also stands in for a weight that is missing.
    expect(replaced(...usual, { ...odd, tonnes: 0 })[0]!.tonnes).toBeCloseTo(140, 6);
  });

  it("takes the median by weight", () => {
    expect(weightedMedian([{ x: 1, w: 1 }, { x: 2, w: 1 }, { x: 9, w: 5 }])).toBe(9);
    // Section 2 of docs/MODEL.md: reaching exactly half is enough. In order of price these add up to 1, 2 and 4.
    expect(weightedMedian([{ x: 3, w: 2 }, { x: 1, w: 1 }, { x: 2, w: 1 }])).toBe(2);
  });
});

describe.each(["seller", "buyer"] as const)("the %ss' own lists", (who) => {
  const read = (side: string) => readFileSync(`data/${side}s-lists.csv`, "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const lines = read(who);
  const [reported, sides] = [readReported(), readSides()];
  const traded = new Set(readFlows().map((f) => `${f.year}-${f.from}-${f.to}`));

  it("name only places that sent a report, and only shipments that BACI has", () => {
    expect(new Set(lines.map(([y]) => y)).size).toBe(30);
    for (const [y, by, half, tenth] of lines) {
      expect(reported.get(by!)?.has(Number(y)), `${by} in ${y}`).toBe(true);
      const others = `${half} ${tenth}`.split(" ").filter(Boolean);
      expect(new Set(others).size).toBe(others.length);
      expect(others.filter((other) => !traded.has(who === "seller" ? `${y}-${by}-${other}` : `${y}-${other}-${by}`))).toEqual([]);
    }
  });

  /** Route by route, 1 for less than half and 2 for less than a tenth. A report without that side of the trade has no list. */
  const marked = (side: "seller" | "buyer", y: number) =>
    new Map(read(side).filter(([at, by]) => at === String(y) && ["used", "none"].includes(sides.get(`${y} ${by}`)![side === "seller" ? "usedOut" : "usedIn"])).flatMap(([, by, ...short]) => short.flatMap((others, n) => others.split(" ").filter(Boolean).map((other) => [side === "seller" ? `${by}-${other}` : `${other}-${by}`, n + 1] as const))));

  it.each([2013, 2014, 2015, 2017, 2022])("are what the site marks for %i", (y) => {
    const f = year(y);
    const [first, mine, others] = who === "seller" ? [1, marked("seller", y), marked("buyer", y)] : [3, marked("buyer", y), marked("seller", y)];
    const marks = new Map([...f.from].map((from, n) => [`${countries[from]!.id}-${countries[f.to[n]!]!.id}`, f.unlisted[n]!]));
    const expected = [...mine].map(([route, n]) => [route, others.has(route) ? 5 : first + n - 1]);
    expect([...marks].filter(([, mark]) => mark === 5 || (who === "seller" ? mark === 1 || mark === 2 : mark > 2)).sort()).toEqual(expected.sort());
    // Russia to Tajikistan is on neither side's list for 2017, and the Emirates to Angola on neither for 2014.
    expect([marks.get("RUS-TJK") === 5, marks.get("ARE-AGO") === 5]).toEqual([y === 2017, y === 2014]);
  });

  it("are missing the share of the dollars that the method page gives", () => {
    const { years, unlisted } = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
    expect(unlisted[who]).toHaveLength(years.length);
    const f = year(2017);
    const route = (n: number) => `${countries[f.from[n]!]!.id}-${countries[f.to[n]!]!.id}`;
    const mine = marked(who, 2017);
    const [all, short] = [f.value, f.value.filter((_, n) => mine.has(route(n)))].map((list) => list.reduce((a, b) => a + b, 0)) as [number, number];
    expect(unlisted[who][years.indexOf(2017)]).toBeCloseTo(short / all, 3);
  });
});

it("has as many routes on nobody's list as section 11 of docs/MODEL.md says", () => {
  const [sides, reported] = [readSides(), readReported()];
  const sent = (y: number, id: string, way: "usedIn" | "usedOut") => reported.get(id)?.has(y) && ["used", "none"].includes(sides.get(`${y} ${id}`)![way]);
  const [short, alone]: [string[], string[]] = [[], []];
  let all = 0;
  for (let y = 1995; y <= 2024; y++) {
    const { from, to, unlisted } = year(y);
    all += unlisted.length;
    unlisted.forEach((mark, n) => {
      const [seller, buyer] = [countries[from[n]!]!.id, countries[to[n]!]!.id];
      if (mark === 5) short.push(`${y} ${seller} ${buyer}`);
      else if (mark && !(sent(y, seller, "usedOut") && sent(y, buyer, "usedIn"))) alone.push(`${y} ${seller} ${buyer}`);
    });
  }
  expect(short).toContain("2017 RUS TJK");
  expect(alone).toContain("2024 HUN SOM");
  expect(readFileSync("docs/MODEL.md", "utf8")).toContain(
    `Those are ${short.length + alone.length} of the ${all.toLocaleString("en-US")} yearly figures for a route: for ${short.length} both lists fall short, ` +
      `as for what Tajikistan bought from Russia in 2017, and for ${alone.length} one does and the other side sent none, as for what Somalia bought from Hungary in 2024.`,
  );
});

it("marks China's sales to Rwanda the way Rwanda's page tells them", () => {
  const rwanda = readFileSync("data/rwanda-other-side.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const at = (id: string) => countries.findIndex((c) => c.id === id);
  for (const y of [2013, 2015, 2017, 2022]) {
    const f = year(y);
    // China's own tonnes for Rwanda, from the other file: 41, 24, none and 4,123.
    const china = Number(rwanda.find(([when]) => when === String(y))![5]);
    expect(f.unlisted[f.from.findIndex((from, n) => from === at("CHN") && f.to[n] === at("RWA"))], `China in ${y}`).toBe(china < 100 ? 2 : 1);
  }
});

describe("what each report has", () => {
  const [sides, reported, flows] = [readSides(), readReported(), readFlows()];
  const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
  const WAYS = [["buys", "usedIn", new Set(flows.map((f) => `${f.year} ${f.to}`))], ["ships", "usedOut", new Set(flows.map((f) => `${f.year} ${f.from}`))]] as const;

  it("is known for every report, on both sides", () => {
    const without = [...reported].flatMap(([id, list]) => [...list].filter((y) => WAYS.some(([, , traded]) => traded.has(`${y} ${id}`)) && !sides.has(`${y} ${id}`)).map((y) => `${id} ${y}`));
    expect(without).toEqual([]);
    expect(sides.get("2013 IRQ")!.usedIn).toBe("side"); // The UN has one total for Iraq that year, for what it shipped.
    expect(sides.get("2005 CMR")!.usedIn).toBe("chapter"); // It has other goods, and nothing of chapter 63, between two years with much of it.
    expect([sides.get("2022 CHN")!.usedIn, sides.get("2022 MEX")!.usedIn]).toEqual(["none", "none"]);
  });
  it.each(WAYS)("says that customs counted none only where it has other goods like them: %s", (side, way) => {
    const none = Object.entries(yearly.own[way]).flatMap(([id, list]) => Object.entries(list).filter(([, { value }]) => value === 0).map(([y]) => `${y} ${id}`));
    expect(none.length).toBeGreaterThan(20);
    expect(none.filter((key) => sides.get(key)![way] === "chapter" || sides.get(key)![way] === "side"), side).toEqual([]);
  });
  it.each(WAYS)("is without one side in the years that the pages know: %s", (side, way, traded) => {
    for (const { id, gaps } of countries) {
      const list = [...(reported.get(id) ?? [])].filter((y) => traded.has(`${y} ${id}`) && ["chapter", "side"].includes(sides.get(`${y} ${id}`)![way]));
      expect(gaps?.[side] ?? [], id).toEqual(list.sort());
    }
    const of = (id: string) => countries.find((c) => c.id === id)!;
    expect([of("IRQ").gaps!.buys, of("HTI").gaps!.buys, of("DNK").gaps!.ships]).toEqual([[2010, 2011, 2012, 2013, 2015, 2016], [1995, 1996, 1997], [1997]]);
    // The policy lab has no words for this: no buyer lacks it in the years that the model starts from.
    expect(countries.filter((c) => c.gaps?.buys?.some((y) => y >= 2021 && y <= 2023))).toEqual([]);
  });
});

describe("what each country's own customs counted", () => {
  const rows = readFileSync("data/own-totals.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const file = new Map(rows.map(([y, id, ...cells]) => [`${y} ${id}`, cells.map((x) => (x === "" ? undefined : Number(x)))]));
  const yearly = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
  const { years, own, usedInValue, usedInTonnes, usedOutValue, usedOutTonnes } = yearly;
  const [reported, late] = [readReported(), readLate()];
  const SIDES = [["bought", own.usedIn, usedInValue, usedInTonnes, 0], ["shipped", own.usedOut, usedOutValue, usedOutTonnes, 2]] as const;

  it.each(SIDES)("is on the site only where it is far from what was %s", (_, side, values, weights, first) => {
    for (const [id, byYear] of Object.entries(side)) {
      for (const [y, { value, tonnes }] of Object.entries(byYear)) {
        const n = years.indexOf(Number(y));
        const said = file.get(`${y} ${id}`)?.slice(first, first + 2) ?? [0, 0];
        // As in the file. A weight with an impossible price is left out.
        expect(Math.abs(value - (said[0] ?? 0)), `${id} in ${y}`).toBeLessThanOrEqual(0.5);
        if (tonnes !== undefined) expect(Math.abs(tonnes - (said[1] ?? 0)), `${id} in ${y}`).toBeLessThanOrEqual(0.5);
        // From a report that came too late for BACI only what is in it. One without used clothes may not be complete yet.
        expect(reported.get(id)?.has(Number(y)) || (late.get(id)?.has(Number(y)) && value > 0), `${id} in ${y}`).toBe(true);
        const far = (mine = 0, here: number) => here >= 1000 && (mine < here / 2 || mine > here * 2);
        expect(far(said[0], values[id]![n]!) || (tonnes !== undefined && far(said[1], weights[id]![n]!)), `${id} in ${y}`).toBe(true);
      }
    }
  });
  it.each(SIDES)("is there for every such year of what was %s", (_, side, values, weights, first) => {
    const missing = countries.flatMap(({ id }) =>
      years.filter((y, n) => {
        const said = file.get(`${y} ${id}`)?.slice(first, first + 2);
        if (!said || !reported.get(id)?.has(y) || side[id]?.[y]) return false;
        const [money, weight] = [said[0] ?? 0, said[1]];
        const [dollars, tonnes] = [values[id]?.[n] ?? 0, weights[id]?.[n] ?? 0];
        // Less than half of both, by a weight that can be right: nothing to doubt about such a report.
        return dollars >= 1000 && tonnes >= 1000 && money < dollars / 2 && weight !== undefined && weight < tonnes / 2 && money / weight < 8 && money / weight > 0.1;
      }).map((y) => `${id} ${y}`),
    );
    expect(missing).toEqual([]);
  });
  it("has the reports that came too late for BACI, and the pages know which years they are", () => {
    for (const { id, unreported = [], late: since = [] } of countries) {
      expect(since, id).toEqual(unreported.filter((y) => file.has(`${y} ${id}`)));
    }
    const of = (id: string) => countries.find((c) => c.id === id)!;
    expect([of("IRQ").late, of("HTI").late, of("HND").late]).toEqual([[2021, 2022, 2023, 2024], [2013, 2014, 2015, 2016, 2017], [2022]]);
    // What the UN's own page says that Iraq bought in 2022: $578,075 and 710,774 kilos.
    expect(own.usedIn.IRQ![2022]).toEqual({ value: 578, tonnes: 711 });
  });
  it("has the countries that the pages name", () => {
    const tonnes = (id: string, y: number) => Math.round(own.usedIn[id]![y]!.tonnes!);
    expect([2021, 2022, 2023].every((y) => own.usedIn.NGA![y]!.value < usedInValue.NGA![years.indexOf(y)]! / 10)).toBe(true);
    expect([tonnes("NGA", 2023), tonnes("AGO", 2022)]).toEqual([817, 93_139]);
    // China and Mexico report every year, and have no used clothes coming in.
    expect([own.usedIn.CHN![2022], own.usedIn.MEX![2022]]).toEqual([{ value: 0, tonnes: 0 }, { value: 0, tonnes: 0 }]);
    // $103.9 million for Rwanda in 2006 can't be right, so nothing is said about it.
    expect(own.usedIn.RWA?.[2006]).toBeUndefined();
  });
});

describe("a country's own total next to the one here", () => {
  it("is far from it when it is less than half or more than twice as much", () => {
    expect([0, 9, 10, 49, 50, 200, 201].map((counted) => gapOf(counted, 100))).toEqual(["none", "little", "less", "less", undefined, undefined, "more"]);
  });
  it("is left out when the report can't be right", () => {
    const here = { value: 100, tonnes: 100 };
    expect(believable({ value: 40, tonnes: 30 }, here)).toEqual({ value: 40, tonnes: 30 });
    expect(believable({ value: 40 }, here)).toEqual({ value: 40 });
    expect(believable({ value: 900 }, here)).toBeUndefined();
    // An impossible price means that one of the two is wrong. If both are far too low, the dollars still say something.
    expect(believable({ value: 40, tonnes: 1, impossible: true }, here)).toEqual({ value: 40 });
    expect(believable({ value: 90, tonnes: 1, impossible: true }, here)).toBeUndefined();
  });
});

it("reads back the bytes it writes", () => {
  const f = {
    year: 2001, from: Uint8Array.of(1, 2), to: Uint8Array.of(3, 4),
    value: Float32Array.of(1.5, 2.5), tonnes: Float32Array.of(3, 4), estimated: Uint8Array.of(0, 1), unlisted: Uint8Array.of(2, 0),
  };
  expect(decodeFlows(encodeFlows(f))).toEqual(f);
  expect(() => decodeFlows(encodeFlows(f).slice(0, 20))).toThrow();
});

describe("today's duties", () => {
  const duties: Record<string, DutyRecord> = JSON.parse(readFileSync("public/data/duties.json", "utf8"));
  const ids = countries.map((c) => c.id);

  it("has what the laws say for East Africa", () => {
    expect(duties.KEN).toMatchObject({ percent: 0.35, perKg: 0.2, rule: "max" });
    expect(duties.UGA).toMatchObject({ percent: 0.5, perKg: 0 });
    expect(duties.RWA).toMatchObject({ percent: 0, perKg: 2.5 });
    expect(duties.ZMB!.perKg).toBeCloseTo(2.5 / 19.06, 3); // K2.50 a kilo, in dollars
  });

  it("has what the laws say where the World Bank's record leaves something out", () => {
    // docs/research/tariffs-today.md has the laws. Amounts in local money are at the average rate of 2021 to 2023.
    expect(duties.PAK).toMatchObject({ percent: 0.15, perKg: 0, deals: { LKA: 0.12, MYS: 0.12 } }); // a deal waives only the 3% tariff
    expect(duties.TUN).toMatchObject({ percent: 0, rule: "sum", all: true });
    expect(duties.TUN!.perKg).toBeCloseTo(1 / 3.0014, 3); // a dinar a kilo
    expect(duties.MOZ).toMatchObject({ percent: 0.2, rule: "sum", all: true });
    expect(duties.MOZ!.perKg).toBeCloseTo(25 / 64.4006, 3); // 25 meticais a kilo
    for (const id of ["TUN", "MOZ"]) expect(duties[id], id).not.toHaveProperty("deals"); // no deal waives these
    expect(duties.CHL).toMatchObject({ percent: 0.06 * 1.5, deals: { USA: 0 } });
    expect(duties.CMR!.percent).toBeCloseTo(0.3 + 0.125 * 1.3, 5);
    expect(duties.CMR!.deals!.GAB).toBe(0.125); // its neighbors pay the excise too
    expect(duties).toMatchObject({ HTI: { percent: 0.32 }, BGD: { percent: 0.28 }, IRQ: { percent: 0.065 } });
    expect(duties.UZB).toMatchObject({ percent: 0.3, perKg: 5, rule: "max", deals: { RUS: 0 } });
    expect(duties.RUS).toMatchObject({ percent: 0.15, rule: "max", year: 2022 });
    for (const id of ["BLR", "KGZ", "ARM"]) expect(duties[id], id).toMatchObject({ percent: 0.15, perKg: duties.RUS!.perKg, rule: "max", year: 2022 });
  });

  it("has Turkey's additional duty for poorer countries too, and none for its free trade partners", () => {
    expect(duties.TUR).toMatchObject({ percent: 0.153, deals: { DEU: 0, GBR: 0, AFG: 0.1, KEN: 0.142 } });
    for (const id of ["PAK", "BGD", "IND"]) expect(duties.TUR!.deals, id).not.toHaveProperty(id); // on an older list
  });

  it("never starts from an average that nobody pays", () => {
    // Canada's two lines are free (for wiping rags) and 18%. The database gives 9%.
    expect(duties.CAN).toMatchObject({ percent: 0.18, deals: { USA: 0, JPN: 0 } });
    const byHand = new Set(rowsOf("duties-by-hand.csv").map(([id]) => id));
    const europe = members(2023);
    for (const [id, year, , low, high] of rowsOf("duties.csv")) {
      const country = id === "EU" ? "DEU" : id!;
      if (europe.has(country) && id !== "EU") continue;
      if (duties[country]?.year === Number(year) && !byHand.has(id)) expect(Number(high) - Number(low), `${id} ${year}`).toBeLessThan(0.01);
    }
  });

  it("gives the European Union one duty, and Britain its own", () => {
    for (const id of members(2023)) expect(duties[id]).toEqual(duties.DEU);
    expect(duties.GBR!.dealsYear).not.toBe(2017); // the deals of 2017 were the Union's
  });

  it("lists as trade deals only suppliers on the map that pay less than everyone else", () => {
    expect(duties.GTM).toMatchObject({ percent: 0.15, deals: { USA: 0 } });
    for (const [id, { percent, perKg, deals = {} }] of Object.entries(duties)) {
      expect(ids).toContain(id);
      for (const [supplier, rate] of Object.entries(deals)) {
        expect(ids, id).toContain(supplier);
        if (perKg > 0) expect(rate, id).toBe(0);
        else expect(rate, id).toBeLessThan(percent);
      }
    }
  });

  it("keeps a deal until the records show that it ended, and never lets one waive a levy", () => {
    // Canada's deal with the Union began in 2017. Pakistan's lower rate is on file for a group nobody lists after 2017.
    expect(duties.DEU!.deals).toMatchObject({ CAN: 0, PAK: 0 });
    expect(duties.UGA!.deals!.KEN).toBe(0.15); // no tariff between neighbors, but Uganda's levy is for everyone
  });

  it("covers nearly all of the trade", () => {
    const { from, to, tonnes } = year(2023);
    let known = 0;
    from.forEach((_, n) => (known += ids[to[n]!]! in duties ? tonnes[n]! : 0));
    expect(known / tonnes.reduce((sum, t) => sum + t, 0)).toBeGreaterThan(0.95);
  });
});
