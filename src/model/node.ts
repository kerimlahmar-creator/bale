// Loads the site's data files from disk, for the command line, the tests and the scorecard.
import { readFileSync } from "node:fs";
import { decodeFlows, type Country, type DutyRecord, type Flows, type RwandaRecords } from "../data/format.ts";
import { buildBase, LAB_YEARS } from "./base.ts";
import type { Base, PresentDuty } from "./types.ts";

const DATA = new URL("../../public/data/", import.meta.url);

export const countries: Country[] = JSON.parse(readFileSync(new URL("countries.json", DATA), "utf8"));

/** What countries charge on used clothes in the lab's base years. */
export const labDuties: Record<string, DutyRecord> = JSON.parse(readFileSync(new URL("duties.json", DATA), "utf8"));

/** What Rwanda itself reported. */
export const rwanda: RwandaRecords = JSON.parse(readFileSync(new URL("rwanda.json", DATA), "utf8"));

export function readFlows(year: number): Flows {
  // Copied, because Node may hand back part of a larger buffer and the columns must start at its beginning.
  return decodeFlows(Uint8Array.from(readFileSync(new URL(`flows/${year}.bin`, DATA))).buffer);
}

export function loadBase(years = LAB_YEARS, duties: Record<string, PresentDuty> = {}): Base {
  return buildBase(years.map(readFlows), countries.map((c) => c.id), duties);
}
