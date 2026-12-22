import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanYear, LIMIT, weightedMedian } from "../src/data/clean.ts";
import { decodeFlows, encodeFlows, type Country } from "../src/data/format.ts";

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

describe("cleaning weights", () => {
  const flow = (from: string, value: number, tonnes: number) => ({ year: 2000, from, to: "X", value, tonnes });
  const normal = Array.from({ length: 10 }, (_, n) => flow("A", 100 + n, 100 + n));

  it("leaves believable weights alone", () => {
    expect(cleanYear(normal).every((f) => !f.replaced)).toBe(true);
  });

  it("replaces a weight that makes the price impossible, and keeps the dollars", () => {
    const bad = cleanYear([...normal, flow("A", 100, 100 * LIMIT * 2), flow("A", 100, 0)]).filter((f) => f.replaced);
    expect(bad).toHaveLength(2);
    for (const f of bad) {
      expect(f.value).toBe(100);
      expect(f.tonnes).toBeCloseTo(100, 6);
    }
  });

  it("takes the median by weight", () => {
    expect(weightedMedian([{ x: 1, w: 1 }, { x: 2, w: 1 }, { x: 9, w: 5 }])).toBe(9);
    // Section 2 of docs/MODEL.md: reaching exactly half is enough. In order of price these add up to 1, 2 and 4.
    expect(weightedMedian([{ x: 3, w: 2 }, { x: 1, w: 1 }, { x: 2, w: 1 }])).toBe(2);
  });
});

it("reads back the bytes it writes", () => {
  const f = {
    year: 2001, from: Uint8Array.of(1, 2), to: Uint8Array.of(3, 4),
    value: Float32Array.of(1.5, 2.5), tonnes: Float32Array.of(3, 4),
  };
  expect(decodeFlows(encodeFlows(f))).toEqual(f);
  expect(() => decodeFlows(encodeFlows(f).slice(0, 20))).toThrow();
});
