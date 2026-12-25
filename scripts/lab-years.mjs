// In which years the policy lab looks for a country's trade deals: section 4 of docs/MODEL.md.
import { readFileSync } from "node:fs";

/** The latest first. WITS has only general duties for 2022 and 2023. */
const YEARS = [2021, 2020, 2019, 2018, 2017];
/** The oldest records that count, for general duties too. They are used where the general duty itself is one of them. */
const OLDER = [2016, 2015];
const duties = JSON.parse(readFileSync("public/data/duties.json", "utf8"));

export const labYears = (country) => (OLDER.includes(duties[country]?.year) ? [...YEARS, ...OLDER] : YEARS);
