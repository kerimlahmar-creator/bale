// Takes the pictures in README.md and the one that shows when someone shares a link to the site.
//
//   npm run build && node scripts/pictures.ts
//
// They are photographs of the built site, so they can't show anything it doesn't.
import { spawn } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 5193;
const SITE = `http://127.0.0.1:${PORT}/bale/`;
type Shot = { file: string; address: string; width: number; height: number; scale: number; ready: string; middle?: string; clip?: [top: number, height: number] };
/** `ready` is something that only stands on the page once it can be photographed, `middle` the words to scroll to. */
const SHOTS: Shot[] = [
  { file: "docs/pictures/globe.png", address: "", width: 1280, height: 800, scale: 1.5, ready: "canvas" },
  { file: "docs/pictures/rwanda.png", address: "rwanda/", width: 1280, height: 800, scale: 1.5, ready: "h1", middle: "Was it the tariff?", clip: [20, 580] },
  { file: "docs/pictures/lab.png", address: "lab/", width: 1280, height: 800, scale: 1.5, ready: "canvas" },
  { file: "docs/pictures/scorecard.png", address: "scorecard/", width: 1280, height: 800, scale: 1.5, ready: "h1" },
  { file: "public/preview.png", address: "", width: 1200, height: 630, scale: 1, ready: "canvas" },
];

const only = process.argv.slice(2);
mkdirSync("docs/pictures", { recursive: true });
const server = spawn(process.execPath, ["tests/e2e/serve.ts", String(PORT)], { stdio: "inherit" });
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
try {
  for (let k = 0; !(await fetch(SITE).catch(() => undefined))?.ok; k++) {
    if (k > 50) throw new Error("The site did not start. Run `npm run build` first.");
    await new Promise((done) => setTimeout(done, 100));
  }
  for (const { file, address, width, height, scale, ready, middle, clip } of SHOTS) {
    if (only.length && !only.some((name) => file.includes(name))) continue;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: "reduce" });
    await page.goto(SITE + address, { waitUntil: "networkidle" });
    await page.locator(ready).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (middle) await page.getByText(middle).evaluate((words) => words.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(800); // the globe draws after the page can be read
    await page.screenshot({ path: file, ...(clip && { clip: { x: 0, y: clip[0], width, height: clip[1] } }) });
    console.log(`${file}  ${Math.round(statSync(file).size / 1000)} kB`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
