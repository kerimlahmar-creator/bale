// Who was in the European Union, by year. Goods move freely inside it, so section 4 of docs/MODEL.md
// puts no duty and no ban between its members.
//
// The dates are those of the accession treaties of 1994, 2003, 2005 and 2011. A country counts for the
// whole of the year it joined in. The United Kingdom left on January 31, 2020, but articles 126 and 127 of its
// withdrawal agreement kept it in the customs union until December 31, so 2020 is its last year here.

const MEMBERS: [first: number, last: number, ids: string][] = [
  [1995, Infinity, "AUT BEL DEU DNK ESP FIN FRA GRC IRL ITA LUX NLD PRT SWE"],
  [1995, 2020, "GBR"],
  [2004, Infinity, "CYP CZE EST HUN LTU LVA MLT POL SVK SVN"], // May 1
  [2007, Infinity, "BGR ROU"], // January 1
  [2013, Infinity, "HRV"], // July 1
];

/** From 1995 on, which is where the trade data start. */
export const members = (year: number): Set<string> =>
  new Set(MEMBERS.filter(([first, last]) => first <= year && year <= last).flatMap(([, , ids]) => ids.split(" ")));
