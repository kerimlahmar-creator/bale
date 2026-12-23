// What the model expects of a tariff too new for the trade data, written down before anyone can know.
// Section 10.7 of docs/MODEL.md. It is the policy lab's own case, so the two pages can't disagree.
//
//   node scripts/forecast.ts
//
// It runs once. A forecast that can be changed later is worth nothing, so it stops when there already is one.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Forecast } from "../src/data/scorecard.ts";
import { LAB_YEARS } from "../src/model/base.ts";
import { drawRanges, MIDDLE } from "../src/model/draws.ts";
import { countries, labDuties, loadBase } from "../src/model/node.ts";
import { outcomeOf } from "../src/model/outcome.ts";
import { decode } from "../src/model/scenario.ts";
import { policyFor, solve } from "../src/model/solve.ts";
import { comparing, logRatio } from "./compare.ts";
import { FROZEN } from "./frozen.ts";

const TO = "public/data/forecast.json";
if (existsSync(TO)) throw new Error(`There already is a forecast in ${TO}, and it must not change.`);

const COUNTRY = "UGA";
const base = loadBase(LAB_YEARS, labDuties);
const policy = policyFor(base, decode(`${COUNTRY}.duty.65p-0kg.sum.general`, countries.map((c) => c.id)));
const find = <C extends { id: string }>(list: C[]) => list.find((c) => c.id === COUNTRY)!;
const { before, after } = find(outcomeOf(base, policy, solve(base, policy, MIDDLE), MIDDLE).importers).tonnes;
const { low, high } = find(drawRanges(base, policy).importers).tonnes;

// How far similar countries move by themselves, over the newest years with the same gaps between them: 2017 to 2019
// against 2021 to 2023. The forecast compares 2023 to 2025 with 2027 to 2029.
const known = JSON.parse(readFileSync("src/model/events/known.json", "utf8")).events;
const { normal } = comparing(known).measure(COUNTRY, 2020, 2021).row;

const forecast: Forecast = {
  made: new Date().toLocaleDateString("en-CA"),
  rules: FROZEN,
  title: "Uganda raises its levy on used clothes",
  about: "On July 1, 2026 Uganda raised its environmental levy on used clothes from 15% to 30%. With the 35% tariff, that makes 65% instead of 50%.",
  country: COUNTRY,
  since: "2026-07-01",
  baseYears: [2023, 2024, 2025],
  windowYears: [2027, 2028, 2029],
  model: logRatio(after, before),
  low: logRatio(low, before),
  high: logRatio(high, before),
  normal,
  sources: [
    { title: "Uganda Revenue Authority, tax changes for 2026/27", url: "https://ura.go.ug/en/download/tax-amendments-fy-2026-2027/" },
    { title: "EY, June 11, 2026", url: "https://globaltaxnews.ey.com/news/2026-1253-uganda-issues-tax-amendment-acts-for-2026" },
    { title: "Uganda’s Finance Act 2014, for the old levy", url: "https://www.bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,%202014.pdf" },
  ],
};
writeFileSync(TO, JSON.stringify(forecast, (_, x) => (typeof x === "number" ? +x.toPrecision(6) : x), 1) + "\n");
console.log(forecast);
