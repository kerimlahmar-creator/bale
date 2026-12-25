// The Rwanda story. Rwanda's tonnes are real. The scores behind the last three steps are made up (tests/fixtures), except
// where a test says otherwise, so everything here holds whatever the real ones are.
import { existsSync, readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { Scorecard } from "../../src/data/scorecard.ts";
import { accessible, expect, noSideways, open, test } from "./test.ts";

const MADE_UP = JSON.parse(readFileSync("tests/fixtures/scorecard-made-up.json", "utf8")) as Scorecard;
const serve = (page: Page, card: Scorecard | null) => page.route("**/data/scorecard.json*", (route) => route.fulfill({ json: card }));

const steps = (page: Page) => page.locator(".telling ol > li");
const shown = (page: Page) => page.locator(".layer[data-on]");
const isPhone = (page: Page) => page.viewportSize()!.width < 700;
/** Scrolls until a step is the one being read, and its picture has faded in. `top`: where its first line stands then. */
async function readStep(page: Page, n: number, top = isPhone(page) ? 400 : 260) {
  await steps(page).nth(n).evaluate((step, top) => scrollTo(0, step.getBoundingClientRect().top + scrollY - top), top);
  await expect(steps(page).nth(n)).toHaveAttribute("data-now", "true");
  await expect(shown(page)).toHaveCSS("opacity", "1");
}
const bales = (year: number, came: string, out: string) => [`Came in, ${year} ${came} tonnes`, `Went out again, ${year} ${out} tonnes`];

test.describe("with made-up scores", () => {
  test.beforeEach(({ page }) => serve(page, MADE_UP));

  test("tells the story as plain text, in order, and each picture in a sentence", async ({ page }) => {
    await open(page, "rwanda/");
    await expect(page).toHaveTitle("Bale: Rwanda’s 2016 tariff");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Did Rwanda’s tariff keep used clothes out?");
    await expect(steps(page)).toHaveCount(12);
    const heard = await page.locator("main").ariaSnapshot();
    const order = [
      'heading "Did Rwanda’s tariff keep used clothes out?" [level=1]', "On paper, yes, for five years", "These are Rwanda’s own records", "In 2015 Rwanda brought in 37,384 tonnes", "in 2015, 37,384 tonnes came in, 1,583 went out again and 35,801 stayed",
      "On July 1, 2016 it raised the tariff to $2.50 a kilo", "Imports fell that very month", "about half as much as in 2015", "Against 2014, imports in 2017 were 20% lower", "But 17,400 tonnes went out again", "So on paper almost nothing stayed: 625 tonnes", "about $1.8 million in 2017, against about $9.3 million",
      "Did the trade fall by 27% or by 99%?", "In 2019, 2,350 tonnes more went out than came in", "what came in over three years, −27%, and what stayed, −99%", "It was meant to be a plan for all of East Africa", "In July 2018 the US suspended", "The fall did not last", "2024: −3,546 tonnes", "Was it the tariff, or would it have happened anyway?", "Nine in ten of those countries ended within 2.5 times", "For a tariff like this, the model says that trade falls by 55%", "Take other years, and the answer changes. In 2020 to 2022, what stayed was 69% lower",
      'link "What if Kenya did the same?"', 'heading "What these records can’t say" [level=2]', "How much was smuggled back", 'heading "What others have found" [level=2]', 'heading "Why other records have other numbers" [level=2]', "what Rwanda itself reported",
    ].map((words) => heard.indexOf(words));
    expect(order).not.toContain(-1);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(heard).not.toContain("All suppliers"); // the picture's own words are only for those who see it
    await noSideways(page);
    await accessible(page);
  });

  test("the picture follows the steps, down and up again", async ({ page }) => {
    test.slow(); // it reads all twelve, and waits for each picture
    await open(page, "rwanda/");
    const heads = shown(page).locator(".bale-head");
    const faded = (bale: number) => shown(page).locator(".bale").nth(bale).locator(".fold[data-faded]");
    await expect(heads).toHaveText(bales(2015, "37,384", "1,583"));
    await expect(shown(page)).toContainText("Stayed: 35,801 tonnes");
    await expect(shown(page).getByText(/^One wire every (5,000 tonnes|10,000 t)$/)).toBeVisible();
    await readStep(page, 1);
    await expect(shown(page)).toHaveClass(/layer-kilo/);
    await expect(shown(page).locator(".price")).toHaveText(["Price $0.84Tariff about $0.29Until June 2016", "Price $0.84Tariff $2.50From July 2016"]);
    // Drawn to scale, and the new tariff has grown to all of its height.
    await expect(shown(page).locator(".raised")).toHaveCSS("transform", "none");
    const high = await shown(page).locator(".price rect").evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().height));
    expect(high[0]).toBeCloseTo(high[2]!, 0);
    expect(high[1]! / high[0]!).toBeCloseTo(0.35, 1);
    expect(high[3]! / high[2]!).toBeCloseTo(2.5 / 0.84, 1);
    await readStep(page, 2);
    await expect(shown(page)).toHaveClass(/layer-months/);
    await expect(shown(page).locator(".column")).toHaveCount(2 * 48);
    await expect(shown(page)).toContainText("New tariff, July 2016");
    await readStep(page, 3);
    await expect(heads).toHaveText(bales(2017, "18,024", "17,400"));
    await expect(faded(0)).toHaveCount(0);
    await expect(faded(1)).toHaveCount(2);
    await readStep(page, 4);
    await expect(faded(0)).toHaveCount(1);
    await expect(faded(1)).toHaveCount(0);
    await readStep(page, 5);
    await expect(shown(page).locator(".fold[data-faded]")).toHaveCount(0);
    await expect(shown(page)).toContainText("Stayed: 625 tonnes");
    await readStep(page, 6);
    await expect(shown(page)).toHaveClass(/layer-counts/);
    await expect(shown(page).locator(".bale-head")).toHaveText([
      "Came in, 2013 to 2015 80,985 tonnes", "Came in, 2017 to 2019 59,049 tonnes", "Stayed, 2013 to 2015 77,964 tonnes", "Stayed, 2017 to 2019 996 tonnes",
    ]);
    // The point of this picture is how much is missing at the end of the second bale, and of the fourth.
    await expect(shown(page).locator(".between")).toHaveText(["27% less", "99% less"]);
    const gaps = await shown(page).locator(".between").evaluateAll((lines) => lines.map((line) => line.getBoundingClientRect().width));
    expect(gaps[1]! / gaps[0]!).toBeCloseTo((77_964 - 996) / (80_985 - 59_049), 0);
    // Every year is a piece of its own, named in its middle, also where a wire crosses it.
    await expect(shown(page).locator(".key")).toHaveText(isPhone(page) ? "One wire every 20,000 t" : "One wire every 20,000 tonnes");
    const [first] = await shown(page).locator(".bale svg").evaluateAll((all) =>
      all.map((svg) => {
        const boxes = (what: string) => [...svg.querySelectorAll(what)].map((e) => e.getBoundingClientRect());
        return { folds: boxes(".fold").map((b) => [b.left, b.right]), tags: boxes(".tag rect").map((b) => (b.left + b.right) / 2) };
      }),
    );
    expect(first!.tags).toHaveLength(3);
    first!.tags.forEach((middle, n) => expect(Math.abs(middle - (first!.folds[n]![0]! + first!.folds[n]![1]!) / 2)).toBeLessThan(14));
    for (const n of [1, 2]) expect(first!.folds[n]![0]! - first!.folds[n - 1]![1]!).toBeCloseTo(9, 0);
    // No wire stands alone in the white between two pieces.
    const alone = await shown(page).locator(".bale svg").evaluateAll((all) =>
      all.flatMap((svg) => {
        const folds = [...svg.querySelectorAll(".fold")].map((e) => e.getBoundingClientRect());
        const wires = [...svg.querySelectorAll('path[stroke-width="2.5"]')].map((e) => e.getBoundingClientRect()).map((b) => (b.left + b.right) / 2);
        return wires.filter((x) => folds.slice(1).some((f, n) => x > folds[n]!.right - 3 && x < f.left + 3));
      }),
    );
    expect(alone).toEqual([]);
    await expect(shown(page)).toHaveCount(1);
    await readStep(page, 7);
    await expect(heads).toHaveText(bales(2018, "19,688", "16,967"));
    await readStep(page, 8);
    await expect(shown(page)).toHaveClass(/layer-every/);
    await expect(shown(page)).toContainText("−3,546");
    await readStep(page, 9);
    await expect(shown(page).locator(".similar .key")).toHaveText("Rwanda28 similar countries, until 2023Off the scale");
    // The first and the last year are named, and every year in which Rwanda's line is below the picture has an arrow there.
    const names = (await shown(page).locator(".similar-drawn text").allTextContents()).filter((text) => /^\d{4}$/.test(text));
    expect([names[0], names.at(-1)]).toEqual(["2011", "2024"]);
    await expect(shown(page).locator(".gone-off")).toHaveCount(5); // 2017, 2018, 2019, 2021 and 2024
    await expect(shown(page).locator(".similar-drawn")).toContainText("−99% on average");
    await readStep(page, 10);
    await expect(shown(page).locator(".doubling text")).toHaveText(["−55%", "−99%", "−55%", "−30%"]);
    await accessible(page);
    await readStep(page, 11);
    await expect(shown(page)).toHaveClass(/layer-range/);
    await expect(shown(page)).toContainText("The model’s range");
    await expect(shown(page)).toContainText("99% less69% less");
    await readStep(page, 1);
    await expect(shown(page)).toHaveClass(/layer-kilo/);
    await readStep(page, 0);
    await expect(heads).toHaveText(bales(2015, "37,384", "1,583"));
  });

  test("the question and its answer come first, and then a picture that nothing lies on", async ({ page, isMobile }) => {
    for (const [width, height] of isMobile ? [[375, 812], [320, 640]] : [[1280, 900], [820, 1180]]) {
      await page.setViewportSize({ width: width!, height: height! });
      await open(page, "rwanda/");
      const question = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
      const picture = (await page.locator(".picture").boundingBox())!;
      if (width! < 1000) expect(picture.y).toBeGreaterThan(question.y + question.height);
      if (height! > 800) expect(picture.y + picture.height).toBeLessThanOrEqual(height!); // all of it on the first screen
      // What a wire stands for is under the bales, and the small chart has its title and says when the tariff came.
      const key = (await shown(page).locator(".key").boundingBox())!;
      for (const bale of await shown(page).locator(".bale").all()) {
        const { y, height: high } = (await bale.boundingBox())!;
        expect(key.y).toBeGreaterThanOrEqual(y + high - 1);
      }
      await expect(shown(page).locator(".columns .titled")).toContainText("Came in, every year");
      await expect(shown(page).locator(".columns")).toContainText("New tariff, July 2016");
      await noSideways(page);
    }
    await page.getByRole("link", { name: "Why they differ" }).click();
    await expect(page.getByRole("heading", { name: "Why other records have other numbers" })).toBeInViewport();
  });

  test("the picture stays in view, shows all of itself, and hides no text", async ({ page, isMobile }) => {
    test.slow();
    await open(page, "rwanda/");
    const picture = page.locator(".picture");
    const height = page.viewportSize()!.height;
    for (let n = 1; n < 12; n++) {
      // The last one is followed by the end of the story, which takes the picture along once it has been read.
      await readStep(page, n, n === 11 && !isMobile ? height / 2 : undefined);
      const box = (await picture.boundingBox())!;
      expect(box.y).toBe(isMobile ? 0 : 48);
      expect(box.y + box.height).toBeLessThanOrEqual(isMobile ? 316 : height);
      const past = await shown(page).evaluate((layer) => layer.getBoundingClientRect().bottom - layer.closest(".picture")!.getBoundingClientRect().bottom);
      expect(past).toBeLessThanOrEqual(0);
      // The whole step can be read at once, under the picture on a phone and beside it on a desktop.
      const step = (await steps(page).nth(n).boundingBox())!;
      expect(step.height).toBeLessThan(isMobile ? height - 316 : height);
    }
  });

  test("whatever the Tab key reaches is not behind the picture", async ({ page, isMobile }) => {
    await open(page, "rwanda/");
    const links = page.locator(".telling a");
    await links.first().focus();
    for (let n = 1; n < (await links.count()); n++) {
      await page.keyboard.press("Tab");
      await expect(links.nth(n)).toBeFocused();
      const [top, bottom] = await links.nth(n).evaluate((link) => [link.getBoundingClientRect().top, link.getBoundingClientRect().bottom]);
      expect(top).toBeGreaterThanOrEqual(isMobile ? 316 : 0);
      expect(bottom).toBeLessThanOrEqual(page.viewportSize()!.height);
    }
  });

  test("gives the scorecard's words, and leads to its row", async ({ page }) => {
    await open(page, "rwanda/");
    const [word, because] = ["Model too weak", "Trade moved more than the model said."];
    await expect(steps(page).nth(10)).toContainText(`What stayed in the country: ${word}. ${because}`);
    await steps(page).nth(10).getByRole("link", { name: "Rwanda on the scorecard" }).click();
    const row = page.locator("#eac-2016-rwanda-kept");
    await expect(row.getByRole("button")).toHaveAttribute("aria-expanded", "true");
    await expect(row.locator(".test-word")).toHaveText(word);
    await expect(row.locator(".test-why")).toHaveText(because);
  });

  test("nothing slides when someone asks for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "rwanda/");
    await readStep(page, 1);
    await expect(shown(page).locator(".raised")).toHaveCSS("transform", "none");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    for (const [n, year, came, out] of [[3, 2017, "18,024", "17,400"], [7, 2018, "19,688", "16,967"]] as const) {
      await readStep(page, n);
      expect(await shown(page).locator(".bale-head").allTextContents()).toEqual(bales(year, came, out));
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    }
  });

  test("every chart answers to a mouse and to a finger", async ({ page, isMobile }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: "reduce" }); // or a bale would still be sliding under the finger
    await open(page, "rwanda/");
    /** Points at a part of a drawing, counted from its left and its top. */
    async function pointAt(drawing: string, nth: number, x: number, y: number) {
      const box = (await shown(page).locator(drawing).nth(nth).boundingBox())!;
      const [left, top] = [box.x + box.width * x, box.y + box.height * y];
      await (isMobile ? page.touchscreen.tap(left, top) : page.mouse.move(left, top));
    }
    const tip = shown(page).locator(".tip");
    const dark = shown(page).locator('.column[fill="var(--ink)"]');
    await readStep(page, 4);
    await pointAt(".bale svg", 1, 0.2, 0.5);
    await expect(tip).toHaveText("DR Congo15,427 tonnes, 89%");
    await pointAt(".columns", 0, 0.99, 0.5);
    await expect(tip).toHaveText("202417,076 in, 20,622 out, −3,546 stayed"); // and the tip of the bale is gone
    await expect(dark).toHaveCount(1);
    await readStep(page, 1);
    await expect(tip).toHaveCount(0); // a finger can't move away, so the page moving on closes it
    await pointAt(".kilo", 0, 0.3, 0.5);
    await expect(tip).toHaveText("Until June 2016Tariff: 35% of the price");
    await pointAt(".kilo", 0, 0.8, 0.5);
    await expect(tip).toHaveText("From July 2016Tariff: 3.0 times the price");
    await readStep(page, 2);
    await pointAt(".columns", 0, 0.99, 0.5);
    await expect(tip).toHaveText(/^(November|December) 20171,\d{3} tonnes in, 1,\d{3} out$/); // a finger is wider than a month
    await expect(dark).toHaveCount(2); // that month in both rows
    await readStep(page, 6);
    await pointAt(".bale svg", 0, 0.05, 0.5);
    await expect(tip).toHaveText("201321,092 tonnes, 26%");
    await readStep(page, 9);
    const arrow = (await shown(page).locator(".gone-off").first().boundingBox())!;
    await (isMobile ? page.touchscreen.tap(arrow.x + 6, arrow.y + 5) : page.mouse.move(arrow.x + 6, arrow.y + 5));
    await expect(tip).toHaveText("Rwanda2017: −98%");
    await readStep(page, 11);
    await pointAt(".columns", 0, 0.99, 0.5);
    await expect(tip).toContainText("−3,546 stayed");
    if (isMobile) return;
    await page.mouse.move(5, 400);
    await expect(tip).toHaveCount(0);
  });

  test("without the scores the story is told all the same, and they can be asked for again", async ({ page, quiet }) => {
    let broken = true;
    await page.route("**/data/scorecard.json*", (route) => (broken ? route.abort() : route.fulfill({ json: MADE_UP })));
    await open(page, "rwanda/");
    await expect(steps(page)).toHaveCount(9);
    await expect(page.getByRole("alert")).toContainText("Rwanda’s scores did not load. Check your connection and try again.");
    await expect(page.getByRole("heading", { name: "What others have found" })).toHaveCount(1);
    await accessible(page);
    await readStep(page, 8);
    const place = () => steps(page).nth(8).evaluate((step) => Math.round(step.getBoundingClientRect().top + scrollY));
    const before = await place();
    broken = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(steps(page)).toHaveCount(12);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(await place()).toBe(before); // nothing above it moved
    quiet.length = 0;
  });

  test("on an upright tablet the picture is above the text, and stays", async ({ page, isMobile }) => {
    test.skip(isMobile, "One size is enough.");
    await page.setViewportSize({ width: 820, height: 1180 });
    await open(page, "rwanda/");
    for (const n of [2, 6, 10]) {
      await readStep(page, n, 680);
      const picture = (await page.locator(".picture").boundingBox())!;
      expect(picture.y).toBe(0);
      expect(picture.y + picture.height).toBeLessThan((await steps(page).nth(n).boundingBox())!.y);
      const past = await shown(page).evaluate((layer) => layer.scrollHeight - layer.clientHeight);
      expect(past).toBeLessThanOrEqual(0);
    }
    await noSideways(page);
  });

  test("a phone held sideways has the whole picture beside the text", async ({ page, isMobile }) => {
    test.skip(!isMobile, "One size is enough.");
    await page.setViewportSize({ width: 812, height: 375 });
    await open(page, "rwanda/");
    for (const n of [1, 2, 4, 6, 9, 10, 11]) {
      await readStep(page, n, 150);
      const picture = (await page.locator(".picture").boundingBox())!;
      expect(picture.y).toBe(8);
      expect(picture.y + picture.height).toBeLessThanOrEqual(375);
      const past = await shown(page).evaluate((layer) => layer.scrollHeight - layer.clientHeight);
      expect(past).toBeLessThanOrEqual(0);
    }
    await noSideways(page);
  });

  test("a low window has the picture first and then the text", async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await open(page, "rwanda/");
    await steps(page).nth(5).scrollIntoViewIfNeeded();
    await expect(page.locator(".picture")).not.toBeInViewport();
    await noSideways(page);
  });
});

test("does without the last three steps while there are no scores, and still leads to the lab", async ({ page }) => {
  await serve(page, null);
  await open(page, "rwanda/");
  await expect(steps(page)).toHaveCount(9);
  await expect(steps(page).last()).toContainText("The fall did not last");
  await expect(page.getByRole("link", { name: "What if Kenya did the same?" })).toHaveAttribute("href", "../lab/");
  await readStep(page, 7);
  await expect(shown(page).locator(".bale-head").first()).toContainText("Came in, 2018");
  await accessible(page);
});

test("says when the records did not load, and tries again", async ({ page, quiet }) => {
  let broken = true;
  await page.route("**/data/rwanda.json*", (route) => (broken ? route.abort() : route.continue()));
  await page.goto("./rwanda/");
  await expect(page.getByRole("alert")).toContainText("Rwanda’s records did not load. Check your connection and try again.");
  await accessible(page);
  const name = page.getByRole("heading", { level: 1 });
  const before = await name.boundingBox();
  broken = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(steps(page).first()).toBeVisible();
  expect(await name.boundingBox()).toEqual(before);
  quiet.length = 0;
});

test("a link to one of its parts goes there", async ({ page }) => {
  await page.goto("./rwanda/#found");
  await expect(page.getByRole("heading", { name: "What others have found" })).toBeInViewport();
  await expect(page.getByRole("heading", { level: 1 })).not.toBeInViewport();
});

test("works with the real scores", async ({ page }) => {
  test.skip(!existsSync("public/data/scorecard.json"), "The tests have not been run yet.");
  await open(page, "rwanda/");
  await expect(steps(page)).toHaveCount(12);
  await expect(page.locator("main")).not.toContainText(/NaN|undefined|Infinity/);
  await readStep(page, 10);
  await expect(shown(page).locator(".doubling")).toHaveCount(2);
  await noSideways(page);
  await accessible(page);
});
