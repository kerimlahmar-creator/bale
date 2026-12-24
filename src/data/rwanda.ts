// What Rwanda's tariff on used clothes brings in, by its customs' own count. The Rwanda page and scripts/score.ts share
// this sum, so that they can't say different things.
import type { RwandaRecords, Yearly } from "./format.ts";

/** Dollars on a kilo at this price: 35% or $0.20, whichever was higher. */
export const oldTariff = (price: number): number => Math.max(0.35 * price, 0.2);
/** Dollars on a kilo since July 2016. */
export const NEW_TARIFF = 2.5;
const LAST_OLD_YEAR = 2015;
/** The old one was a share of the price with freight, which is about a tenth more. */
const FREIGHT = 1.1;

/** Dollars a kilo at the exporter's port. */
export function priceIn({ years, usedInValue, usedInTonnes }: Yearly, year: number): number {
  const n = years.indexOf(year);
  return usedInValue.RWA![n]! / usedInTonnes.RWA![n]!;
}
export const clearedIn = ({ years, cleared }: RwandaRecords, year: number): number => cleared[years.indexOf(year)]!;
/** Our own sum, in dollars: the tonnes that customs cleared into the country, times the tariff. */
export const collectedIn = (records: RwandaRecords, yearly: Yearly, year: number): number =>
  clearedIn(records, year) * 1000 * (year > LAST_OLD_YEAR ? NEW_TARIFF : oldTariff(FREIGHT * priceIn(yearly, year)));
