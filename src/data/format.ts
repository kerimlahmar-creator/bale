// The small files the site loads. `scripts/build-data.ts` writes them, and `src/site/data.ts` and `src/model/node.ts` read them.
import type { PresentDuty } from "../model/types.ts";
import type { OwnTotal } from "./own.ts";

export type Country = {
  /** ISO 3166 three-letter code, or BACI's own for a place without one. */
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** World Bank region name, or "Other". */
  region: string;
  /** ISO numeric code: the id of the country's outline on the map, when it has one. */
  shape: string | null;
  /** The years for which there is no report of its own trade, so all that is known comes from its partners. */
  unreported?: number[];
  /** Those of them whose report has reached the United Nations since, too late for these records. */
  late?: number[];
  /**
   * The years whose report has nothing about what it bought, or shipped, or at least none of the goods that used clothes are
   * grouped with, although its partners' reports have some. From data/reported-sides.csv.
   */
  gaps?: { buys?: number[]; ships?: number[] };
  /** What its rules say about buying used clothes, where they are banned or nearly so. From data/bans.csv. */
  ban?: string;
};

/** One year of used-clothing trade. Column arrays, one entry per exporter-importer pair. */
export type Flows = {
  year: number;
  from: Uint8Array;
  to: Uint8Array;
  /** Thousand US dollars at the exporter's port (FOB). */
  value: Float32Array;
  /** Tonnes, after `clean.ts`. */
  tonnes: Float32Array;
  /** 1 where `clean.ts` replaced the weight, so that it is an estimate from the value. */
  estimated: Uint8Array;
  /**
   * Whose own list lacks it, although that side sent a report: 1 where the seller's has less than half of these dollars, 2
   * where it has less than a tenth or none, and 3 and 4 the same for the buyer's. The figure then rests on the other side's
   * word. 5 is where neither list has half of them. From data/sellers-lists.csv and data/buyers-lists.csv.
   */
  unlisted: Uint8Array;
};

/** What each country bought and shipped in every year, by its id, with one number per year. Values are thousand US dollars. */
export type Yearly = {
  years: number[];
  usedInValue: Record<string, number[]>;
  usedInTonnes: Record<string, number[]>;
  usedOutValue: Record<string, number[]>;
  usedOutTonnes: Record<string, number[]>;
  /**
   * How much of a country's tonnes comes from weights that `clean.ts` replaced, in the years in which that is at least
   * a quarter: `{ PAK: { 2021: 0.479 } }`. Those are estimates, worked out from the dollars.
   */
  estimated: { usedIn: Record<string, Record<number, number>>; usedOut: Record<string, Record<number, number>> };
  /**
   * The share of each year's dollars, in all the world, for which the seller's own list has less than half, and the buyer's
   * (`Flows.unlisted`), and for which one of the two sent no report at all, or one without that side of its trade. What neither
   * list has counts for both.
   */
  unlisted: Record<"seller" | "buyer" | "silent", number[]>;
  /**
   * What a country's own customs counted, in the years in which that is less than half of the dollars or the tonnes here, or
   * more than twice as much: `{ AGO: { 2022: { value: 91203, tonnes: 93139 } } }`. No tonnes means no weight to go by.
   * `neither` is the part of the dollars here, and of the tonnes, that is on nobody's list: neither has half of it, or one
   * hasn't and the other side sent none. It is there if either part is a tenth or more.
   */
  own: Record<"usedIn" | "usedOut", Record<string, Record<number, OwnTotal & { neither?: [dollars: number, tonnes: number] }>>>;
};

/** What Rwanda itself reported, in tonnes, for the story. The columns line up with `years`. */
export type RwandaRecords = {
  years: number[];
  imports: number[];
  exports: number[];
  /** The part of its exports that went to DR Congo. */
  toCongo: number[];
  /** Customs' count of used clothes cleared into the country. Null where the source stops. */
  cleared: (number | null)[];
  /** What all other countries together say they shipped to Rwanda. Null for years we didn't ask about. */
  sellers: (number | null)[];
  /** China's part of that. Null for years in which its list has no line for Rwanda. */
  chinaSent: (number | null)[];
  /** What DR Congo says it got from Rwanda. Null for years without a report. */
  congoGot: (number | null)[];
  /** New clothes that Rwanda's customs counted coming in: for babies, men and women, and T-shirts. Null where the source stops. */
  newClothes: (number | null)[];
  /** The same for all kinds of new clothes, by what it told the United Nations. Null for years we didn't ask about. */
  allNewClothes: (number | null)[];
  /** How many people lived there, from the World Bank. */
  people: number[];
  /** The years around the tariff again, by month. The first is a January. */
  months: { from: number; imports: number[]; exports: number[] };
};

/**
 * public/data/duties.json, by country: what it charges on used clothes in the lab's base years. A country that is not
 * in the file has no duty on record that could be used.
 */
export type DutyRecord = PresentDuty & {
  /** The year the general duty was recorded. */
  year: number;
  /** The year the trade deals were recorded. The database has none for 2022 and 2023. */
  dealsYear?: number;
  /** True where a trade deal does not spare its suppliers a charge per kilo, so that the model has everyone paying all of it. */
  all?: true;
  note?: string;
  /** Where imports are banned or need a licence, although trade is on record. */
  ban?: string;
};

const HEADER = 8;

/** Bytes: year (u32), pair count (u32), values (f32 each), tonnes (f32 each), from, to, estimated and unlisted (u8 each). */
export function encodeFlows(f: Flows): ArrayBuffer {
  const n = f.from.length;
  const buffer = new ArrayBuffer(HEADER + n * 12);
  new Uint32Array(buffer, 0, 2).set([f.year, n]);
  new Float32Array(buffer, HEADER, n).set(f.value);
  new Float32Array(buffer, HEADER + n * 4, n).set(f.tonnes);
  new Uint8Array(buffer, HEADER + n * 8, n).set(f.from);
  new Uint8Array(buffer, HEADER + n * 9, n).set(f.to);
  new Uint8Array(buffer, HEADER + n * 10, n).set(f.estimated);
  new Uint8Array(buffer, HEADER + n * 11, n).set(f.unlisted);
  return buffer;
}

export function decodeFlows(buffer: ArrayBuffer): Flows {
  const [year = 0, n = 0] = new Uint32Array(buffer, 0, 2);
  if (buffer.byteLength !== HEADER + n * 12) throw new Error("This year's trade file is damaged.");
  return {
    year,
    value: new Float32Array(buffer, HEADER, n),
    tonnes: new Float32Array(buffer, HEADER + n * 4, n),
    from: new Uint8Array(buffer, HEADER + n * 8, n),
    to: new Uint8Array(buffer, HEADER + n * 9, n),
    estimated: new Uint8Array(buffer, HEADER + n * 10, n),
    unlisted: new Uint8Array(buffer, HEADER + n * 11, n),
  };
}
