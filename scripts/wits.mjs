// The World Bank's own numbers for places, shared by the scripts that ask its tariff service (WITS).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const iso = createRequire(import.meta.url)("i18n-iso-countries");

/** The service's list of places. The ones with isreporter="1" have tariffs of their own. */
export const LIST = "https://wits.worldbank.org/API/V1/wits/datasource/trn/country/ALL";
/** Where the list is kept. */
export const KEPT_LIST = "data-raw/wits-countries.xml";
/** The number of every place that reports by that list, with its name there. */
const reportersIn = (xml) =>
  [...xml.matchAll(/<wits:country countrycode="(\w+)" isreporter="1"[\s\S]*?<wits:name>(.*?)<\/wits:name>/g)].map(([, code, name]) => [code, name]);

/** Places that are not under their ISO number. The European Union reports once for all its members. */
const OWN = { 918: "EU", 158: "S19", 736: "SDN" };
/** Reporters that BACI has no trade for: Czechoslovakia ended in 1992, and Switzerland's records include Liechtenstein's trade. */
const NO_TRADE = ["200", "438"];

/**
 * BACI's code for a reporter in one year. Serbia kept the number 891 when Montenegro left in 2006, and Sudan's records
 * are under two numbers. Undefined for a number that nobody here knows, so that no country can get lost unseen.
 */
export function placeOf(code, year) {
  if (NO_TRADE.includes(code)) return null;
  if (code === "891") return year < 2006 ? "SCG" : "SRB";
  return OWN[code] ?? iso.numericToAlpha3(code);
}

/**
 * Every number that a tariff can be under, with the name of its place. Our places by their ISO numbers are not enough:
 * the service files Serbia, Taiwan and the old Sudan under others. Its own list is not enough either: it leaves out the
 * United Kingdom, Somalia and more that it has tariffs for.
 */
export function toAsk(xml) {
  const reporters = reportersIn(xml);
  if (reporters.length < 100) throw new Error("The service's list of countries is not whole.");
  const lost = reporters.filter(([code]) => placeOf(code, 2020) === undefined);
  if (lost.length) throw new Error(`Which place is ${lost.map(([code, name]) => `${name} (${code})`).join(", ")}? It has to be in scripts/wits.mjs.`);
  const ours = JSON.parse(readFileSync("public/data/countries.json", "utf8")).flatMap(({ id, name }) => (iso.alpha3ToNumeric(id) ? [[iso.alpha3ToNumeric(id), name]] : []));
  return new Map([...ours, ...reporters.filter(([code]) => placeOf(code, 2020) !== null)]);
}

/** The number to ask for, for years since 2012. */
export const numberOf = (country) => ({ EU: "918", S19: "158", SRB: "891" })[country] ?? iso.alpha3ToNumeric(country);
