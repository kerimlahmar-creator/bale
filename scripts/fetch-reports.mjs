// Which places reported their own trade to the United Nations for each year, in time for BACI 202601.
//
//   node scripts/fetch-reports.mjs          writes data/trade-reports.csv
//
// BACI puts together what the buyer and the seller reported. Where one of them sent nothing it has only the other's word,
// and trade between two places that both sent nothing is not in it at all.
import { writeFileSync } from "node:fs";

/** No report came out between December 19, 2025 and February 13, 2026, so any day in between gives the same list. */
const TOO_LATE = "2026-01-20";
/**
 * The UN lists these four under a later day, but BACI has trade for these years that only they can have reported,
 * because the other side sent nothing. tests/data.test.ts checks that no other report is needed.
 */
const IN_TIME = { GEO: [2021, 2023, 2024], PHL: [2023] };

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function reportsFor(year) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const reply = await fetch(`https://comtradeapi.un.org/public/v1/getDA/C/A/HS?period=${year}`, { signal: AbortSignal.timeout(60_000) });
      if (reply.ok) return (await reply.json()).data;
      await wait(1000 * (Number(reply.headers.get("retry-after")) || 3 * attempt));
    } catch {
      await wait(3000 * attempt);
    }
  }
  throw new Error(`No answer for ${year}. Nothing was written.`);
}

const reported = new Map(Object.entries(IN_TIME).map(([place, years]) => [place, [...years]]));
for (let year = 1995; year <= 2024; year++) {
  for (const { reporterISO: place, firstReleased } of await reportsFor(year)) {
    if (firstReleased < TOO_LATE) reported.set(place, [...(reported.get(place) ?? []), year]);
  }
  await wait(500);
}
/** 1995-1998 2001: runs of years, because most places report every year. */
const runs = (years) =>
  [...new Set(years)]
    .sort((a, b) => a - b)
    .reduce((list, year) => {
      const last = list.at(-1);
      if (last?.[1] === year - 1) last[1] = year;
      else list.push([year, year]);
      return list;
    }, [])
    .map(([first, last]) => (first === last ? first : `${first}-${last}`))
    .join(" ");
const lines = [...reported].map(([place, years]) => `${place},${runs(years)}`).sort();
writeFileSync("data/trade-reports.csv", ["iso3,years_reported", ...lines].join("\n") + "\n");
console.log(`${lines.length} places`);
