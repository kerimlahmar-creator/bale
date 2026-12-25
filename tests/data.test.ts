import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IMPOSSIBLE, judgeWeights, nameOf, repairWeights, UNUSUAL, weightedMedian } from "../src/data/clean.ts";
import { decodeFlows, encodeFlows, type Country, type DutyRecord, type Yearly } from "../src/data/format.ts";
import { members } from "../src/model/eu.ts";
import { readFlows, readReported } from "../scripts/flows.ts";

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

describe("the sellers' own lists", () => {
  const lines = readFileSync("data/sellers-lists.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const reported = readReported();
  const traded = new Set(readFlows().map((f) => `${f.year}-${f.from}-${f.to}`));

  it("names only sellers that sent a report, and only shipments that BACI has", () => {
    expect(new Set(lines.map(([y]) => y)).size).toBe(30);
    for (const [y, seller, half, tenth] of lines) {
      expect(reported.get(seller!)?.has(Number(y)), `${seller} in ${y}`).toBe(true);
      const buyers = `${half} ${tenth}`.split(" ").filter(Boolean);
      expect(new Set(buyers).size).toBe(buyers.length);
      expect(buyers.filter((buyer) => !traded.has(`${y}-${seller}-${buyer}`))).toEqual([]);
    }
  });

  it("are what the site marks, and what Rwanda's page says of China", () => {
    const rwanda = readFileSync("data/rwanda-other-side.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
    for (const y of [2013, 2015, 2017, 2022]) {
      const f = year(y);
      const marks = new Map([...f.from].map((from, n) => [`${countries[from]!.id}-${countries[f.to[n]!]!.id}`, f.unlisted[n]]));
      const listed = lines.filter(([at]) => at === String(y)).flatMap(([, seller, ...short]) => short.flatMap((buyers, n) => buyers.split(" ").filter(Boolean).map((buyer) => [`${seller}-${buyer}`, n + 1] as const)));
      expect([...marks].filter(([, mark]) => mark).sort()).toEqual([...listed].sort());
      // China's own tonnes for Rwanda, from the other file: 41, 24, none and 4,123.
      const china = Number(rwanda.find(([at]) => at === String(y))![5]);
      expect(marks.get("CHN-RWA"), `China in ${y}`).toBe(china < 100 ? 2 : 1);
    }
  });

  it("are missing the share of the dollars that the method page gives", () => {
    const { years, unlisted } = JSON.parse(readFileSync("public/data/yearly.json", "utf8")) as Yearly;
    expect(unlisted).toHaveLength(years.length);
    const f = year(2017);
    const [all, short] = [f.value, f.value.filter((_, n) => f.unlisted[n])].map((list) => list.reduce((a, b) => a + b, 0)) as [number, number];
    expect(unlisted[years.indexOf(2017)]).toBeCloseTo(short / all, 3);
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

  it("gives the European Union one duty, and Britain its own", () => {
    for (const id of members(2023)) expect(duties[id]).toEqual(duties.DEU);
    expect(duties.GBR!.dealsYear).not.toBe(2017); // the deals of 2017 were the Union's
  });

  it("lists as trade deals only suppliers on the map that pay less than everyone else", () => {
    expect(duties.GTM).toMatchObject({ percent: 0.15, deals: { USA: 0 } });
    // Tunisia's last tariff on record is from 2016, so its deals are looked for as far back: Arab countries, not the EU.
    expect(duties.TUN).toMatchObject({ year: 2016, dealsYear: 2015, deals: { MAR: 0, ARE: 0 } });
    expect(duties.TUN!.deals).not.toHaveProperty("ITA");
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
