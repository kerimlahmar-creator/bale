// Takes the pictures in README.md and the one that shows when someone shares a link to the site.
//
//   npm run build && node scripts/pictures.ts
//
// They are photographs of the built site, so they can't show anything it doesn't. The one for sharing is a page of the
// site too, with less on it and everything larger, because most people see it 400 pixels wide.
import { spawn } from "node:child_process";
import { mkdirSync, statSync } from "node:fs";
import { chromium } from "@playwright/test";

const PORT = 5193;
const SITE = `http://127.0.0.1:${PORT}/bale/`;
type Shot = { file: string; address: string; width: number; height: number; scale: number; ready: string; middle?: string; style?: string };
/** The name of the site, the name of a place, its two bales, and the globe behind them. */
const SHARED = `
  .skip, nav, .intro, .controls, .name p, .lead, .numbers > .titled, .strip, .bales .key, .bales .note, .bales ~ *, .side > :not(.globe), .globe-name, .tag, .rest, #film, .foot { display: none !important; }
  .header, .name, .numbers { position: absolute; left: 32px; z-index: 1; margin: 0 !important; padding: 0; border: 0; }
  .header { top: 20px; }
  .brand { gap: 14px; padding: 0; }
  .brand b { font-size: 44px; line-height: 48px; }
  .brand span { font-size: 27px; }
  .page { padding: 0; }
  .name { top: 88px; }
  .place { font-size: 112px !important; line-height: 88px; }
  .numbers { top: 188px; width: 392px; grid-template-columns: 392px; }
  .bales-drawn { gap: 13px; margin-top: 0; }
  .bale-head { font-size: 25px; line-height: 30px; }
  .side .globe { position: absolute; right: -4px; top: 36px; width: 400px; height: 400px; max-height: none; margin: 0; }
`;
/** Only the step of the story that the picture belongs to, so that no other one is cut in half. */
const ONE_STEP = ".telling li:not([data-now]) { visibility: hidden; }";
/** `ready` is something that only stands on the page once it can be photographed, `middle` the words to scroll to. The heights end between two lines. */
const SHOTS: Shot[] = [
  { file: "docs/pictures/rwanda.png", address: "rwanda/", width: 1280, height: 700, scale: 1.5, ready: "h1", middle: "Was it the tariff, or", style: ONE_STEP },
  { file: "docs/pictures/lab.png", address: "lab/", width: 1280, height: 789, scale: 1.5, ready: "text=With other plausible numbers" },
  { file: "docs/pictures/scorecard.png", address: "scorecard/", width: 1280, height: 757, scale: 1.5, ready: "h1" },
  { file: "public/preview.png", address: "", width: 800, height: 420, scale: 1.5, ready: "canvas", style: SHARED },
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
  for (const { file, address, width, height, scale, ready, middle, style } of SHOTS) {
    if (only.length && !only.some((name) => file.includes(name))) continue;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: "reduce" });
    await page.goto(SITE + address, { waitUntil: "networkidle" });
    await page.locator(ready).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (style) await page.addStyleTag({ content: style });
    if (middle) await page.getByText(middle).evaluate((words) => words.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(800); // the globe draws after the page can be read
    await page.screenshot({ path: file });
    console.log(`${file}  ${Math.round(statSync(file).size / 1000)} kB`);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
