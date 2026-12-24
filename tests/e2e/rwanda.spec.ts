// The Rwanda story. Rwanda's tonnes are real. The scores behind the last two steps are made up (tests/fixtures), except
// where a test says otherwise, so everything here holds whatever the real ones are.
import { existsSync, readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { Scorecard } from "../../src/data/scorecard.ts";
import { accessible, expect, noSideways, open, test } from "./test.ts";

const MADE_UP = JSON.parse(readFileSync("tests/fixtures/scorecard-made-up.json", "utf8")) as Scorecard;
const serve = (page: Page, card: Scorecard | null) => page.route("**/data/scorecard.json*", (route) => route.fulfill({ json: card }));

const steps = (page: Page) => page.locator(".telling ol > li");
const shown = (page: Page) => page.locator(".layer[data-on]");
/** Scrolls until a step is the one being read, and its picture has faded in. */
async function readStep(page: Page, n: number) {
  const top = page.viewportSize()!.width < 700 ? 400 : 260;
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
    await expect(steps(page)).toHaveCount(11);
    const heard = await page.locator("main").ariaSnapshot();
    const order = [
      'heading "Did Rwanda’s tariff keep used clothes out?" [level=1]', "On paper, yes, for three years", "In 2015 Rwanda brought in 37,384 tonnes", "in 2015, 37,384 tonnes came in, 1,583 went out again and 35,801 stayed",
      "On July 1, 2016 it raised the tariff to $2.50 a kilo", "Imports fell that very month", "about half as much as in 2015", "Against 2014, imports in 2017 were 20% lower", "But 17,400 tonnes went out again", "So on paper almost nothing stayed: 625 tonnes", "about $1.8 million in 2017, against about $9.3 million",
      "Did the trade fall by 27% or by 99%?", "In 2019, 2,350 tonnes more went out than came in", "imports −27%, what stayed −99%", "In July 2018 the US answered", "The fall did not last", "2024: −3,546 tonnes", "Was it the tariff?", "Nine in ten of them stayed within 2.5 times", "For a tariff like this, the model says that trade falls by 55%",
      'link "What if Kenya did the same?"', 'heading "What these records can’t say" [level=2]', "How much was smuggled back", 'heading "What others have found" [level=2]', 'heading "Why the globe has other numbers" [level=2]', "what Rwanda itself reported",
    ].map((words) => heard.indexOf(words));
    expect(order).not.toContain(-1);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(heard).not.toContain("All suppliers"); // the picture's own words are only for those who see it
    await noSideways(page);
    await accessible(page);
  });

  test("the picture follows the steps, down and up again", async ({ page }) => {
    await open(page, "rwanda/");
    const heads = shown(page).locator(".bale-head");
    const faded = (bale: number) => shown(page).locator(".bale").nth(bale).locator(".fold[data-faded]");
    await expect(heads).toHaveText(bales(2015, "37,384", "1,583"));
    await expect(shown(page)).toContainText("Stayed: 35,801 tonnes");
    await expect(shown(page).getByText(/^One wire every (5,000 tonnes|10,000 t)$/)).toBeVisible();
    await readStep(page, 1);
    await expect(shown(page)).toHaveClass(/layer-kilo/);
    await expect(shown(page).locator(".kilo")).toHaveText(["Price $0.84Tariff about $0.29", "Price $0.84Tariff $2.50"]);
    // Drawn to scale, and the new tariff has grown to all of its length.
    const wide = await shown(page).locator(".kilo > *").evaluateAll((parts) => parts.map((part) => part.getBoundingClientRect().width));
    expect(wide[0]).toBeCloseTo(wide[2]!, 0);
    expect(wide[1]! / wide[0]!).toBeCloseTo(0.35, 1);
    expect(wide[3]! / wide[2]!).toBeCloseTo(2.5 / 0.84, 1);
    await expect(shown(page).locator("[data-inside]")).toHaveCSS("clip-path", "inset(0px)");
    await readStep(page, 2);
    await expect(shown(page)).toHaveClass(/layer-months/);
    await expect(shown(page).locator("rect")).toHaveCount(2 * 48);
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
    await expect(shown(page).locator(".doubling text")).toHaveText(["−27%", "−99%"]);
    await expect(shown(page)).toHaveCount(1);
    await readStep(page, 7);
    await expect(heads).toHaveText(bales(2018, "19,688", "16,967"));
    await readStep(page, 8);
    await expect(shown(page)).toHaveClass(/layer-every/);
    await expect(shown(page)).toContainText("−3,546");
    await readStep(page, 9);
    await expect(shown(page).locator(".similar .key")).toHaveText("Rwanda28 similar countries");
    await readStep(page, 10);
    await expect(shown(page).locator(".doubling text")).toHaveText(["−55%", "−99%", "−55%", "−30%"]);
    await accessible(page);
    await readStep(page, 1);
    await expect(shown(page)).toHaveClass(/layer-kilo/);
    await readStep(page, 0);
    await expect(heads).toHaveText(bales(2015, "37,384", "1,583"));
  });

  test("the picture stays in view, shows all of itself, and hides no text", async ({ page, isMobile }) => {
    await open(page, "rwanda/");
    const picture = page.locator(".picture");
    const height = page.viewportSize()!.height;
    for (let n = 1; n < 11; n++) {
      await readStep(page, n);
      const box = (await picture.boundingBox())!;
      expect(box.y).toBe(isMobile ? 0 : 24);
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
    const [word, because] = ["Too weak", "Trade moved more than the model said."];
    await expect(steps(page).last()).toContainText(`What stayed in the country: ${word}. ${because}`);
    await steps(page).last().getByRole("link", { name: "Rwanda on the scorecard" }).click();
    const row = page.locator("#eac-2016-rwanda-kept");
    await expect(row.getByRole("button")).toHaveAttribute("aria-expanded", "true");
    await expect(row.locator(".test-word")).toHaveText(word);
    await expect(row.locator(".test-why")).toHaveText(because);
  });

  test("nothing slides when someone asks for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "rwanda/");
    await readStep(page, 1);
    await expect(shown(page).locator("[data-inside]")).toHaveCSS("clip-path", "inset(0px)");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    for (const [n, year, came, out] of [[3, 2017, "18,024", "17,400"], [7, 2018, "19,688", "16,967"]] as const) {
      await readStep(page, n);
      expect(await shown(page).locator(".bale-head").allTextContents()).toEqual(bales(year, came, out));
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    }
  });

  test("a low window has the picture first and then the text", async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await open(page, "rwanda/");
    await steps(page).nth(5).scrollIntoViewIfNeeded();
    await expect(page.locator(".picture")).not.toBeInViewport();
    await noSideways(page);
  });
});

test("does without the last two steps while there are no scores, and still leads to the lab", async ({ page }) => {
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

test("works with the real scores", async ({ page }) => {
  test.skip(!existsSync("public/data/scorecard.json"), "The tests have not been run yet.");
  await open(page, "rwanda/");
  await expect(steps(page)).toHaveCount(11);
  await expect(page.locator("main")).not.toContainText(/NaN|undefined|Infinity/);
  await readStep(page, 10);
  await expect(shown(page).locator(".doubling")).toHaveCount(2);
  await noSideways(page);
  await accessible(page);
});
