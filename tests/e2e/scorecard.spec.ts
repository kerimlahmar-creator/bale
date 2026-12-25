// The scorecard page. The scores in most of these tests are made up (tests/fixtures), so they say nothing about the
// model. The last two open the real file, or do without it while there is none, and hold whatever the scores are.
import { existsSync, readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import type { Scorecard } from "../../src/data/scorecard.ts";
import { spot } from "../../src/site/changes.ts";
import { accessible, expect, noSideways, open, test } from "./test.ts";

const read = <T>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const MADE_UP = read<Scorecard>("tests/fixtures/scorecard-made-up.json");
const FORECAST: unknown = read("tests/fixtures/forecast-made-up.json");
const REAL = "public/data/scorecard.json";

async function serve(page: Page, card: unknown, forecast: unknown) {
  await page.route("**/data/scorecard.json*", (route) => route.fulfill({ json: card }));
  await page.route("**/data/forecast.json*", (route) => route.fulfill({ json: forecast }));
}
const group = (page: Page, heading: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: heading }) });

test.describe("with made-up scores", () => {
  test.beforeEach(({ page }) => serve(page, MADE_UP, FORECAST));

  test("asks, answers with a count, and says that the tests are weak", async ({ page }) => {
    await open(page, "scorecard/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Does the model get real policy changes right?");
    await expect(page.locator(".lead")).toHaveText(
      "After 6 of 14 changes, trade moved no more than it often does by itself, so they can’t be judged. Of the other 8, the model was in range for 2, too weak for 4, too strong for 1 and wrong about the direction for 1.",
    );
    await expect(page.getByText("These tests are weak, and that was known before they were run.")).toBeVisible();
    // What the marks and "Can't tell" mean is said once, before the first row.
    await expect(page.locator(".doubling-key").first().locator("li")).toHaveText([/^What the model said, with its range\.\s*$/, /^What happened\. The change in tonnes next to/, /^Normal ups and downs\. .*“Can’t\stell” means/]);
    await noSideways(page);
    await accessible(page);
  });

  test("has every row in its own group, with one word, and the reason if it says more than that", async ({ page }) => {
    await open(page, "scorecard/");
    const known = group(page, "Policy changes found in laws and news");
    await expect(known).toContainText("How imports moved was already known when these were sorted");
    await expect(known.locator(".test")).toHaveCount(8);
    const [good, unclear] = ["Tunisia", "Chile"].map((name) => known.locator(".test", { hasText: name })) as [Locator, Locator];
    await expect(good.locator(".test-word")).toHaveText("In range");
    await expect(good.locator(".test-why")).toHaveText("What happened is inside the model’s range.");
    await expect(unclear.locator(".test-word")).toHaveText("Can’t tell");
    await expect(unclear.locator(".test-why")).toHaveCount(0);
    await unclear.getByRole("button").click();
    await expect(unclear.locator(".opened")).toContainText("The change was no bigger than normal ups and downs.");

    const seen = group(page, "A case already seen: Rwanda");
    await expect(seen).toContainText("so it is in no score");
    await expect(seen.locator(".test-what")).toContainText(["What stayed in the country", "Imports"]);

    const record = group(page, "Big tariff changes on record");
    await expect(record).toContainText("so they count for more");
    await expect(record.locator(".test")).toHaveCount(6);

    const bans = group(page, "Import bans, not scored");
    await expect(bans).toContainText("The model says that a ban stops all trade, so only what happened is drawn.");
    await expect(bans.locator(".test-word")).toHaveText("Can’t tell");
    await expect(bans.getByRole("img")).toHaveAccessibleName(/^What happened: −30%\./);
    await expect(bans.getByRole("img").locator("circle")).toHaveCount(1);
    await expect(group(page, "Not tested").locator("li h3")).toHaveText(["Nigeria March 2010", "Togo January 2019"]);
  });

  test("draws the model hollow, what happened solid, and says both in words", async ({ page }) => {
    await open(page, "scorecard/");
    const drawing = page.locator("#made-up-per-kilo").getByRole("img");
    await expect(drawing).toHaveAccessibleName("The model said −61%, with a range from −78% to −39%. What happened: −55%. Normal ups and downs: up to 1.6 times, up or down.");
    await expect(drawing.locator("text")).toHaveText(["−61%", "−55%"]);
    await expect(drawing.locator("circle").nth(0)).toHaveAttribute("fill", "var(--cotton)");
    await expect(drawing.locator("circle").nth(1)).toHaveAttribute("fill", "var(--ink)");
    // Beside the names of the lines, on a phone too.
    await expect(page.locator(".doubling-axis:visible").first()).toHaveText("¼HalfNo changeDouble4 times");
  });

  test("puts every mark of a row where its numbers say", async ({ page }) => {
    await open(page, "scorecard/");
    // A fall and a rise, so that a drawing that is the wrong way round can't pass.
    for (const id of ["made-up-per-kilo", "made-up-cut"]) {
      const row = MADE_UP.rows.find((r) => r.id === id)!;
      const { width, circles, range, band } = await page.locator(`#${id} .doubling svg`).evaluate((svg) => {
        const of = (element: Element | null, name: string) => Number(element?.getAttribute(name));
        const rect = svg.querySelector("rect");
        return {
          width: of(svg, "width"),
          circles: [...svg.querySelectorAll("circle")].map((c) => of(c, "cx")),
          range: svg.querySelector("path[stroke-dasharray]")!.getAttribute("d")!.match(/[\d.]+/g)!.map(Number),
          band: [of(rect, "x"), of(rect, "x") + of(rect, "width")],
        };
      });
      const at = (x: number) => Math.round(spot(x, width));
      expect(circles.map(Math.round), id).toEqual([at(row.model), at(row.happened)]);
      expect([range[0], range[2]].map((x) => Math.round(x!)), id).toEqual([at(row.low), at(row.high)]);
      expect(band.map(Math.round), id).toEqual([at(-row.normal), at(row.normal)]);
    }
  });

  test("a row opens and closes by keyboard, and shows its sources, its numbers and the chart", async ({ page }) => {
    await open(page, "scorecard/");
    const row = page.locator("#made-up-per-kilo");
    const button = row.getByRole("button", { name: "Tunisia 2009" });
    await button.focus();
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(row.getByRole("heading", { name: "Was it the tariff?" })).toBeVisible();
    await expect(row.getByText("Compared with that, Tunisia’s imports fell by 55%.")).toBeVisible();
    await expect(row.locator(".similar svg[width]").last()).toBeVisible();
    await expect(row.locator(".similar .key")).toHaveText("Tunisia14 similar countries");
    await expect(row.locator("dl")).toContainText("The model was off by a factor of1.2");
    await expect(row.locator(".bale-head")).toHaveText([/^2006 to 2008 [\d,]+ tonnes a year$/, /^2010 to 2012 [\d,]+ tonnes a year$/]);
    await expect(row.getByRole("link", { name: "A made-up source" }).first()).toBeVisible();
    await noSideways(page);
    await accessible(page);
    await expect(button).toBeFocused();
    await page.keyboard.press("Space");
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(row.getByRole("heading", { name: "Was it the tariff?" })).toBeHidden();
  });

  test("a row opens with a click anywhere on it, and says what was corrected", async ({ page }) => {
    await open(page, "scorecard/");
    const row = page.locator("#EGY-2002");
    await expect(row).toContainText("All import taxes, 60% to 25%");
    await row.locator(".test-word").click();
    await expect(row.getByRole("button", { name: "Egypt 2002" })).toHaveAttribute("aria-expanded", "true");
    const opened = row.locator(".opened");
    await expect(opened.locator(".similar svg[width]").last()).toBeVisible();
    await expect(opened.getByRole("heading", { name: "Corrected after the first scores" })).toBeVisible();
    await expect(opened).toContainText("and it didn’t change. It was first tested with the customs duty alone, 40% to 5%.");
    await expect(row).toContainText("Model too weak");
    await expect(row).toContainText("Trade moved more than the model said.");
    await noSideways(page);
    await accessible(page);
    await row.locator(".test-word").click();
    await expect(opened).toHaveCount(0);
  });

  test("a link to one row opens it", async ({ page }) => {
    await open(page, "scorecard/#eac-2016-rwanda-kept");
    const row = page.locator("#eac-2016-rwanda-kept");
    await expect(row.getByRole("button")).toHaveAttribute("aria-expanded", "true");
    await expect(row.getByRole("heading", { level: 3 })).toBeInViewport();
    await expect(row).toContainText("For Rwanda it is imports less exports, from its own reports.");
    await expect(row).toContainText("In 2019, 2,350 tonnes more went out than came in, by these records.");
    await expect(row.locator(".bale-head")).toHaveText([/^2013 to 2015 25,988 tonnes a year$/, /^2017 to 2019 332 tonnes a year$/]);
    await expect(page.locator("[aria-expanded=true]")).toHaveCount(1);
  });

  test("a test that was open is open again after Back, and stands where it stood", async ({ page }) => {
    await open(page, "scorecard/");
    const row = page.locator("#eac-2016-rwanda");
    const opener = row.getByRole("button").first();
    await opener.click();
    await expect(row.locator(".bale-head")).toHaveCount(2);
    const link = row.getByRole("link", { name: /, on the globe$/ });
    await link.scrollIntoViewIfNeeded();
    const stood = (await link.boundingBox())!.y;
    await link.click();
    await expect(page).not.toHaveURL(/scorecard/);
    await page.goBack();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect.poll(async () => Math.abs((await link.boundingBox())!.y - stood)).toBeLessThan(3);
    await opener.click();
    await page.reload();
    await expect(page.locator(".lead")).toBeVisible();
    await expect(opener).toHaveAttribute("aria-expanded", "false");
  });

  test("a link to a part of the page arrives there", async ({ page }) => {
    for (const [part, heading] of [["taken-out", "Taken out after the first scores"], ["corrections", "What the corrections did"]] as const) {
      await page.goto("about:blank"); // so that the page is loaded each time
      await open(page, `scorecard/#${part}`);
      const top = async () => (await page.locator(`#${part}`).getByRole("heading", { name: heading }).boundingBox())!.y;
      await expect.poll(async () => Math.abs(await top())).toBeLessThan(100);
    }
  });

  test("puts beside each score what a perfect model would get", async ({ page }) => {
    await open(page, "scorecard/");
    const scores = group(page, "The scores");
    await expect(scores).toContainText("a score inside that line can’t be told apart from theirs.");
    const skill = scores.locator(".score", { hasText: "Skill" });
    await expect(skill.locator("li").nth(1)).toHaveText(/^All 14 changes0\.07A model that was exactly right would get −0\.06 to 0\.31$/);
    await expect(scores.locator(".score-line svg")).toHaveCount(9);
    // The lines at 0 and 1 are the ruler for everything else on the drawing.
    const drawn = await skill.locator(".score-line svg").first().evaluate((svg) => {
      const [zero, one, ends] = [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number));
      const read = (x: number) => (x - zero![0]!) / (one![0]! - zero![0]!);
      return [Number(svg.querySelector("circle")!.getAttribute("cx")), ends![0]!, ends![2]!].map(read);
    });
    const { skill: score, perfect } = MADE_UP.fits.all!;
    [score, perfect.skill.low, perfect.skill.high].forEach((x, n) => expect(drawn[n]).toBeCloseTo(x, 2));
    await expect(scores).toContainText("The scores say little. All three are where a model that was exactly right could land, but luck alone gives a slope at least this high 41% of the time.");
  });

  test("keeps a change that was taken out, with its reason and what it had scored, and every set of scores", async ({ page }) => {
    await open(page, "scorecard/");
    const record = group(page, "Big tariff changes on record");
    await expect(record).not.toContainText("Morocco");
    await expect(record).toContainText("1 more was taken out later.");
    await expect(group(page, "Policy changes found in laws and news")).not.toContainText("taken out");
    await record.getByRole("link", { name: "taken out later" }).click();
    const out = group(page, "Taken out after the first scores");
    await expect(out.getByRole("heading", { level: 2 })).toBeInViewport();
    await expect(out.locator("li h3")).toHaveText(["Morocco 2004"]);
    await expect(out).toContainText("As tested: 5% to 25%");
    await expect(out).toContainText("so it’s 25% before and after. The model said −16% and imports rose to 2.5 times as much");
    await expect(out).toContainText("It had been judged “Wrong way”.");
    await out.getByText("2 sources").click();
    await expect(out.getByRole("link", { name: "A made-up finance law, p. 9" })).toBeVisible();

    const before = page.getByRole("table", { name: "The scores before and after each correction" });
    await expect(before.locator("tbody tr")).toHaveText([/^First scores, December 22, 202615720\.030\.61$/, /^Weights corrected1593−0\.020\.70$/, /^Import taxes corrected14830\.070\.84$/, /^With the closest one put back1593−0\.020\.70$/, /^Without the closest one that stayed13720\.050\.80$/]);
    await noSideways(page);
    await accessible(page);
  });

  test("has all the numbers in a table, and as a file", async ({ page }) => {
    await open(page, "scorecard/");
    const numbers = group(page, "All the numbers");
    const table = numbers.getByRole("table", { name: "Every test in numbers" });
    await expect(table.locator("tbody tr")).toHaveCount(16); // all but the bans and what was taken out
    await numbers.getByRole("button", { name: "Show all 18" }).click();
    await expect(table.locator("tbody tr")).toHaveCount(18);
    await expect(table.getByRole("row", { name: "Morocco 2004" })).toContainText("Taken out");
    await expect(table.getByRole("row", { name: "Rwanda 2016, what stayed" })).toContainText("−99%");
    await expect(numbers.getByRole("link", { name: "Download CSV" })).toHaveAttribute("href", /data\/scorecard\.csv\?v=\w+$/);
  });

  test("has the forecast, the day it was made, and how small it is", async ({ page }) => {
    await open(page, "scorecard/");
    const forecast = group(page, "A forecast on the record");
    await expect(forecast).toContainText("The model expects Kenya to buy 11% less in 2027 to 2029 than in 2023 to 2025");
    await expect(forecast).toContainText("This was written down on December 31, 2026");
    await expect(forecast.locator(".test-word")).toHaveText("Not known yet");
    await expect(forecast).toContainText("The trade records for 2027 to 2029 come first.");
    await expect(forecast).toContainText("so one country can’t settle much either way");
    await expect(forecast.getByRole("img").locator("circle")).toHaveCount(1); // only what the model expects
  });
});

test("says so while the tests have not been run", async ({ page }) => {
  await serve(page, null, null);
  await open(page, "scorecard/");
  await expect(page.locator(".lead")).toHaveText("The tests have not been run yet.");
  await expect(page.locator("main section")).toHaveCount(0);
  await noSideways(page);
  await accessible(page);
});

test("shows a forecast that came before the tests", async ({ page }) => {
  await serve(page, null, FORECAST);
  await open(page, "scorecard/");
  await expect(page.locator(".lead")).toHaveText("The tests have not been run yet.");
  await expect(page.locator("main section h2")).toHaveText(["A forecast on the record"]);
  await accessible(page);
});

test("says when the scores did not load, and tries again", async ({ page, quiet }) => {
  let broken = true;
  await page.route("**/data/scorecard.json*", (route) => (broken ? route.abort() : route.fulfill({ json: MADE_UP })));
  await page.goto("./scorecard/");
  await expect(page.getByRole("alert")).toContainText("The scores did not load. Check your connection and try again.");
  await accessible(page);
  broken = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".lead")).toContainText("After 6 of 14 changes, trade moved no more than it often does by itself, so they can’t be judged.");
  quiet.length = 0;
});

test("shows the scores when only the forecast did not load", async ({ page, quiet }) => {
  let broken = true;
  await page.route("**/data/scorecard.json*", (route) => route.fulfill({ json: MADE_UP }));
  await page.route("**/data/forecast.json*", (route) => (broken ? route.abort() : route.fulfill({ json: FORECAST })));
  await page.goto("./scorecard/");
  await expect(page.locator(".lead")).toContainText("After 6 of 14 changes, trade moved no more than it often does by itself, so they can’t be judged.");
  const forecast = group(page, "A forecast on the record");
  await expect(forecast.getByRole("alert")).toContainText("The forecast did not load.");
  broken = false;
  await forecast.getByRole("button", { name: "Try again" }).click();
  await expect(forecast.locator(".promise .test")).toHaveCount(1);
  quiet.length = 0;
});

test.describe("with the real scores", () => {
  test.skip(!existsSync(REAL), "The tests have not been run yet.");

  test("shows every test that was run, and why the others were not", async ({ page, request }) => {
    const card = read<Scorecard>(REAL);
    await open(page, "scorecard/");
    const takenOut = card.rows.filter((r) => r.takenOut).length;
    await expect(page.locator("main .test-line .opener")).toHaveCount(card.rows.length - takenOut);
    await expect(page.locator("#taken-out li h3")).toHaveCount(takenOut);
    await expect(group(page, "Not tested").locator("li h3")).toHaveCount(card.notScored.length);
    await expect(page.locator("main")).not.toContainText(/NaN|undefined|Infinity/);
    await noSideways(page);
    await accessible(page);

    const file = await page.getByRole("link", { name: "Download CSV" }).getAttribute("href");
    const csv = await request.get(new URL(file!, page.url()).href);
    expect(csv.status()).toBe(200);
    expect((await csv.text()).trim().split("\n").length).toBeGreaterThanOrEqual(card.rows.length + 1);
  });

  test("says of a result whose weights the country's own customs dispute that it depends on them", async ({ page }) => {
    await open(page, "scorecard/#angola-2020");
    await expect(page.locator(".opened")).toContainText("Angola’s own customs weighed 188,923 tonnes in 2018, not 82,811, and 93,139 tonnes in 2022, not 196,047.");
    await expect(page.locator(".opened")).toContainText("So this result depends on whose weights are right.");
    await expect(page.getByText("By the weights of its own customs, Angola 2020 would be outside and judged “Too weak”.")).toBeVisible();
    await noSideways(page);
    await accessible(page);
  });

  test("opens every row without trouble", async ({ page }) => {
    await open(page, "scorecard/");
    const buttons = page.locator("main .test-line .opener");
    for (let n = 0; n < (await buttons.count()); n++) {
      await buttons.nth(n).press("Enter");
      const opened = page.locator(".opened");
      await expect(opened.locator(".similar svg[width]").last()).toBeVisible();
      await expect(opened.locator(".bale-head")).toHaveCount(2);
      await expect(opened.locator(".opened-parts .sources a").first()).toBeVisible();
      await noSideways(page);
      await buttons.nth(n).press("Enter");
      await expect(opened).toHaveCount(0);
    }
  });
});
