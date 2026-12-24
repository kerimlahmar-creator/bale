// The policy lab in a real browser: the form, the answer and its range, links, and everything by keyboard.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { CASES } from "../../src/site/pages/lab/cases.ts";
import { accessible, expect, globe, noSideways, open, test } from "./test.ts";

test.describe.configure({ timeout: 120_000 });

const lab = (page: Page, link = "") => open(page, `lab/${link}`);
const lead = (page: Page) => page.locator(".lead");
const range = (page: Page) => page.locator(".spread p").first();
/** The range is 400 runs of the model. On a busy computer that takes a while. */
const ready = (page: Page) => expect(range(page)).toHaveText(/other plausible numbers/i, { timeout: 60_000 });
const pick = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });
const box = (page: Page, name: string) => page.getByRole("textbox", { name });
const line = (page: Page, name: string) => page.getByRole("slider", { name });
/** Whole tonnes in a sentence such as "72,100 tonnes a year, down 61% from 186,199". */
const tonnes = async (page: Page) => (await lead(page).innerText()).match(/[\d,]{4,}/g)!.map((x) => Number(x.replaceAll(",", "")));

async function choose(page: Page, field: string, typed: string, name: string): Promise<void> {
  await pick(page, field).click();
  await page.getByRole("searchbox", { name: /^Search countries/ }).fill(typed);
  await page.getByRole("option", { name, exact: true }).click();
}

test("opens on the first case, already worked out", async ({ page, isMobile }) => {
  await lab(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
  await expect(lead(page)).toHaveText(/^At this tariff, the model says Kenya would buy [\d,]+ tonnes a year, down \d+% from 186,\d{3}\.$/);
  await expect(range(page)).toHaveText(/^Working out the range|^With other/);
  await ready(page);
  await expect(page).toHaveTitle("Bale policy lab: Kenya");
  await expect(globe(page)).toBeVisible();
  await expect(page.locator(".gains tbody tr")).toHaveCount(8);
  await expect(page.locator(".gains tfoot")).toHaveText(/^\d+ others\+[\d,]+\st$/);
  await expect(page.getByText(`These ${isMobile ? 8 : 12} routes grow most`)).toHaveText(/with \d+% of all the growth\.$/);
  expect(new URL(page.url()).search).toBe("");
  await noSideways(page);
  await accessible(page);
});

test("what fits in each box: the bale, its two dashed boxes, and the list add up", async ({ page }) => {
  await lab(page);
  await ready(page);
  const said = await page.getByText(/^Of the .* tonnes Kenya would no longer buy/).textContent();
  const [lost, elsewhere, unshipped] = said!.match(/[\d,]{3,}/g)!.map((x) => Number(x.replaceAll(",", "")));
  expect(Math.abs(elsewhere! + unshipped! - lost!)).toBeLessThanOrEqual(1000); // three digits each
  const [after, before] = await tonnes(page);
  expect(Math.abs(before! - after! - lost!)).toBeLessThanOrEqual(1000);
});

test("the slider and the box move the answer, and the range follows when they rest", async ({ page }) => {
  await lab(page);
  await ready(page);
  const [first] = await tonnes(page);
  await line(page, "New tariff, dollars a kilo").focus();
  await page.keyboard.press("PageDown");
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue("2.00");
  await expect.poll(async () => (await tonnes(page))[0]).toBeGreaterThan(first!);
  await ready(page);
  await expect(page).toHaveURL(/lab\/\?v=1&do=KEN\.duty\.0p-2kg\.sum\.general$/);

  await box(page, "New tariff, dollars a kilo").fill("0.4");
  await expect(lead(page)).toHaveText(/buy 1\d\d,\d00 tonnes/);
  await page.getByRole("button", { name: "%", exact: true }).click();
  await expect(box(page, "New tariff, % of the price")).toHaveValue(/^\d\d$/); // about the same tariff
  await box(page, "New tariff, % of the price").fill("150");
  await line(page, "How fast buyers walk away").focus();
  await page.keyboard.press("End");
  await ready(page);
  await expect(range(page)).toHaveText(/^With other plausible numbers beside your own guess: [\d,]+ to [\d,]+ tonnes\.$/);
  await expect(page).toHaveURL(/&buyers=1\.6$/);
});

test("the slider stays where it is when it passes a case's number", async ({ page }) => {
  await page.goto("lab/?v=1&do=KEN.duty.0p-2.4kg.sum.general");
  const slider = line(page, "New tariff, dollars a kilo");
  await expect(slider).toBeVisible();
  const { y } = (await slider.boundingBox())!;
  for (const value of ["2.45", "2.5", "2.55"]) {
    await slider.press("ArrowRight");
    await expect(box(page, "New tariff, dollars a kilo")).toHaveValue(new RegExp(`^${value}0?$`));
    expect((await slider.boundingBox())!.y).toBeCloseTo(y, 0);
  }
});

/** A finger on the glass: down at the first point, along the others, and up. Chrome itself decides whether it scrolls. */
async function swipe(page: Page, from: [number, number], to: [number, number]): Promise<void> {
  const touch = await page.context().newCDPSession(page);
  const at = (part: number) => [{ x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part }];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
  for (let n = 1; n <= 12; n++) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(n / 12) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await touch.detach();
}

for (const name of ["New tariff, dollars a kilo", "How fast buyers walk away"]) {
  test(`a finger that scrolls the page over a slider changes nothing: ${name}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "needs a finger");
    await lab(page);
    await ready(page);
    const slider = line(page, name);
    const [value, sentence] = [await slider.inputValue(), await lead(page).textContent()];
    /** Where the page is once it no longer coasts. */
    const scrolled = () =>
      page.evaluate(async () => {
        for (let last = NaN; last !== scrollY; ) {
          last = scrollY;
          await new Promise((done) => setTimeout(done, 200));
        }
        return scrollY;
      });
    /** The line in the middle of the screen, so that there is room to scroll both ways. */
    const middle = async () => {
      await slider.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
      const { y, height } = (await slider.boundingBox())!;
      return y + height / 2;
    };
    for (const [x, far] of [[290, -200], [60, -160], [290, 150]] as const) {
      const y = await middle();
      const before = await scrolled();
      await swipe(page, [x, y], [x + 5, y + far]);
      expect(Math.abs((await scrolled()) - before)).toBeGreaterThan(80); // it did scroll
      await expect(slider).toHaveValue(value);
    }
    await expect(lead(page)).toHaveText(sentence!);

    // Sideways, the finger has the handle, and the page stays where it is.
    const y = await middle();
    const before = await scrolled();
    await swipe(page, [120, y], [300, y + 10]);
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(Number(value));
    expect(await scrolled()).toBe(before);
    await expect(lead(page)).not.toHaveText(sentence!);
    // A tap puts it where the finger was, and the arrow keys still work.
    await page.touchscreen.tap(60, y);
    await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(Number(value));
    const tapped = Number(await slider.inputValue());
    await slider.press("ArrowRight");
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(tapped);
  });
}

test("a mouse has the handle at once", async ({ page, isMobile }) => {
  test.skip(isMobile, "needs a mouse");
  await lab(page);
  const slider = page.locator(".slide-control").first();
  const { x, y, width, height } = (await slider.boundingBox())!;
  await page.mouse.move(x + 13, y + height / 2);
  await page.mouse.down();
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue(/^0\.\d\d$/);
  await page.mouse.move(x + width - 12, y + height / 2 + 60);
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue("5.00");
  await page.mouse.up();
});

test("a number can be typed as people write it, and the limits are said", async ({ page }) => {
  await lab(page);
  const tariff = box(page, "New tariff, dollars a kilo");
  await tariff.fill("1,5");
  await expect(page).toHaveURL(/KEN\.duty\.0p-1\.5kg/);
  await tariff.blur();
  await expect(tariff).toHaveValue("1.50");

  const limit = page.getByText("The lab goes up to $100.00 a kilo, so the model used that.");
  await tariff.fill("99999");
  await expect(limit).toBeVisible();
  await expect(tariff).toHaveValue("99999"); // it is still being typed
  await expect(page).toHaveURL(/KEN\.duty\.0p-100kg/);
  await tariff.blur();
  await expect(tariff).toHaveValue("100.00");
  await expect(limit).toBeVisible();
  await tariff.fill("-5");
  await expect(limit).toHaveCount(0);
  await expect(page.getByText("A tariff can’t be below zero, so the model used 0.")).toBeVisible();
  await expect(page).toHaveURL(/KEN\.duty\.0p-0kg/);
  await tariff.fill("3");
  await expect(page.locator(".limit")).toHaveCount(0);
  // Letters are not taken, and an empty box changes nothing.
  await tariff.fill("");
  await tariff.pressSequentially("abc");
  await expect(tariff).toHaveValue("");
  await tariff.blur();
  await expect(tariff).toHaveValue("3.00");
  await expect(page).toHaveURL(/KEN\.duty\.0p-3kg/);
});

test("a case fills in the form, and stays a starting point", async ({ page }) => {
  await lab(page);
  await pick(page, "Start from").click();
  await expect(page.getByRole("option")).toHaveCount(CASES.length);
  await page.getByRole("option", { name: "Uganda’s new levy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uganda");
  await expect(lead(page)).toHaveText(/Uganda would buy/);
  await expect(box(page, "New tariff, % of the price")).toHaveValue("65");
  await expect(page.getByRole("link", { name: "Uganda Revenue Authority" })).toBeVisible();
  await box(page, "New tariff, % of the price").fill("80");
  await expect(page).toHaveURL(/UGA\.duty\.80p/);
  await expect(page.getByRole("link", { name: "Uganda Revenue Authority" })).toBeVisible(); // nothing under the pointer jumps
  await pick(page, "Start from").click();
  await page.getByRole("option", { name: "Uganda’s new levy" }).click();
  await expect(box(page, "New tariff, % of the price")).toHaveValue("65");

  // Another country is another step. Back undoes it.
  await choose(page, "Who changes the rules?", "tanz", "Tanzania");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tanzania");
  await expect(pick(page, "Start from")).toHaveText("Your own change");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uganda");
  await expect(box(page, "New tariff, % of the price")).toHaveValue("65");
});

test("a link opens the same result", async ({ page, context }) => {
  await lab(page, "?v=1&do=GHA.duty.60p-0kg.sum.general&buyers=1.4");
  await ready(page);
  const [sentence, spread] = [await lead(page).textContent(), await range(page).textContent()];
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());

  const other = await context.newPage();
  await other.goto(link);
  await ready(other);
  expect([await lead(other).textContent(), await range(other).textContent()]).toEqual([sentence, spread]);
  await expect(line(other, "How fast buyers walk away")).toHaveValue("1.4");
});

test("a damaged or outdated link opens the first case and says so", async ({ page }) => {
  await lab(page, "?v=1&do=KEN.duty.oops");
  await expect(page.getByText("This link is damaged, so the lab opened on its first case.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
  await lab(page, "?v=0&do=UGA.ban");
  await expect(page.getByText("This link was made with another version of the model")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
});

test("a ban stops everything", async ({ page }) => {
  await lab(page);
  await page.getByRole("button", { name: "Ban", exact: true }).click();
  await expect(lead(page)).toHaveText(/^With this ban, the model says Kenya would buy no used clothes, instead of 186,\d{3} tonnes a year\.$/);
  await expect(range(page)).toHaveText("Other plausible numbers give the same answer.");
  await expect(page.getByText("The model takes a ban at its word")).toBeVisible();
  await expect(page.getByText("Price at the border")).toHaveCount(0); // nobody pays one
  await accessible(page);
});

test("a seller's change is about the seller", async ({ page }) => {
  await lab(page);
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Stop exports" }).click();
  await choose(page, "Who stops shipping?", "uk", "United Kingdom");
  await choose(page, "To", "ghana", "Ghana");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("United Kingdom");
  await expect(lead(page)).toHaveText(/^If these shipments stopped, the model says the United Kingdom would ship [\d,]+ tonnes a year, down \d+% from [\d,]+\.$/);
  await expect(page.getByText(/^Ghana would buy [\d,]+ tonnes a year instead of/)).toBeVisible();
  await expect(page).toHaveURL(/do=GBR\.exportBan\.GHA$/);

  await page.getByRole("button", { name: "Give more or less" }).click();
  await expect(lead(page)).toHaveText(/^With 20% more given away, the model says the United Kingdom would ship [\d,]+ tonnes a year, up \d+% from [\d,]+\.$/);
  await expect(page.getByRole("heading", { name: "Where the extra would go" })).toBeVisible();
  await ready(page);
  await accessible(page);
});

test("a group, with each member in a table", async ({ page }) => {
  await lab(page);
  await choose(page, "Who changes the rules?", "east african", "East African Community");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("East African Community");
  await expect(lead(page)).toHaveText(/^If all 5 charged this tariff, the model says the East African Community would buy/);
  const members = page.getByRole("table", { name: /^Each country/ });
  await expect(members.locator("tbody tr")).toHaveCount(5);
  await expect(page.getByText("Don’t trust Rwanda’s part of this answer.")).toBeVisible();
  await ready(page);
  await expect(members.locator("tbody tr").first()).toHaveText(/^Kenya186,\d{3}\st[\d,]+\st[\d,]+ to [\d,]+\st$/);
  await page.getByRole("button", { name: "Take out Rwanda" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Burundi and 3 others");
  await expect(page.getByText("Don’t trust")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Take out Tanzania" })).toBeFocused();
  await noSideways(page);
  await accessible(page);
});

test("Rwanda comes with a warning above its answer", async ({ page }) => {
  await lab(page, "?v=1&do=RWA.duty.0p-1kg.sum.general");
  const warning = page.getByText("Don’t trust this answer.");
  await expect(warning).toBeVisible();
  await expect(page.locator(".warning")).toHaveText(/\d+% of the used clothes it brought in from 2021 to 2023 went on to DR Congo/);
  expect((await warning.boundingBox())!.y).toBeLessThan((await lead(page).boundingBox())!.y);
  await expect(page.locator(".pinned")).toHaveText(/^Not to be trusted/);
});

test("up to three changes, one open at a time", async ({ page }) => {
  await lab(page);
  await page.getByRole("button", { name: "Add another change" }).click();
  await expect(page.getByText("Change 2 of 2")).toBeVisible();
  await expect(pick(page, "Who changes the rules?")).toBeFocused();
  await page.getByRole("button", { name: "Ban", exact: true }).click();
  await expect(lead(page)).toHaveText(/^With these changes, the model says Kenya and /);
  await page.getByRole("button", { name: "Add another change" }).click();
  await expect(page.getByRole("button", { name: "Add another change" })).toHaveCount(0);
  await page.getByRole("button", { name: "Edit change 1" }).click();
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue("2.50");
  await accessible(page);
  await page.getByRole("button", { name: "Remove change 3" }).click();
  await page.getByRole("button", { name: "Remove change 2" }).click();
  await expect(page.getByRole("button", { name: "Add another change" })).toBeFocused();
  await expect(lead(page)).toHaveText(/^At this tariff, the model says Kenya would buy/);
});

test("reset goes back to today's rules, and a rule can have two parts", async ({ page }) => {
  await lab(page);
  await page.getByRole("button", { name: "Reset to today’s rules" }).click();
  await expect(lead(page)).toHaveText(/^Kenya bought 186,\d{3} tonnes a year\. Nothing is changed yet\.$/);
  await expect(box(page, "New tariff, % of the price")).toHaveValue("35");
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue("0.20");
  await expect(page.getByText("They pay 35% of the price or $0.20 a kilo, whichever is higher.")).toBeVisible();
  await expect(page.locator(".globe")).toHaveCount(0);
  await page.getByRole("button", { name: "Use one part" }).click();
  await expect(box(page, "New tariff, dollars a kilo")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "End trade deals too" }).click();
  await expect(page).toHaveURL(/do=KEN\.duty\.35p-0kg\.sum$/);
  await expect(lead(page)).toHaveText(/^At this tariff, the model says Kenya would/);
});

test("says so when there is nothing to compare, or no tariff to start from", async ({ page }) => {
  await lab(page, "?v=1&do=CHL.ban.TUV");
  await expect(lead(page)).toHaveText(/^With this ban, the model says Chile would still buy [\d,]+ tonnes a year\. Nothing changes\.$/);
  await expect(page.getByText("No trade in these years falls under this policy")).toBeVisible();
  await expect(page.locator(".bale")).toHaveCount(1);
  await lab(page, "?v=1&do=IRQ.duty.40p-0kg.sum.general");
  await expect(page.getByText("We could not find a tariff for Iraq, so the model starts from zero.")).toBeVisible();
  await expect(page.locator(".rule-part").getByText("Before")).toHaveCount(0); // nobody knows where it would be
});

test("the new answer is read out once it has settled, and nothing on arrival", async ({ page }) => {
  await lab(page);
  await ready(page);
  const said = page.locator("[aria-live=polite]");
  await page.waitForTimeout(1200); // longer than it waits before it speaks
  await expect(said).toHaveText(["", ""]);
  await line(page, "New tariff, dollars a kilo").press("PageDown");
  await expect(said).toHaveText([/^At this tariff, the model says Kenya would buy/, /^With other plausible numbers/], { timeout: 60_000 });
});

test("the CSV file has the question, the link and every country", async ({ page }) => {
  await lab(page, "?v=1&do=KEN.ban");
  await ready(page);
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download CSV" }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("bale-lab-kenya.csv");
  const text = readFileSync(await file.path(), "utf8");
  expect(text).toContain("What was asked,Kenya bans used clothes from every country.");
  expect(text).toContain("/lab/?v=1&do=KEN.ban");
  expect(text).toMatch(/\nKenya,KEN,buyer,186\d{3}(\.\d+)?,0,0,0\n/);
  expect(text.split("\n").length).toBeGreaterThan(300);
});

test("everything works with the keyboard alone", async ({ page }) => {
  await lab(page);
  await page.keyboard.press("Tab"); // the skip link
  await page.keyboard.press("Enter");
  const to = async (name: RegExp) => {
    for (let n = 0; n < 40; n++) {
      await page.keyboard.press("Tab");
      const at = await page.evaluate(() => {
        const e = document.activeElement;
        return `${e?.getAttribute("aria-label") ?? ""} ${e?.textContent ?? ""}`.trim();
      });
      if (name.test(at)) return;
    }
    throw new Error(`Tab never reached ${name}`);
  };
  await to(/^Who changes the rules/);
  await page.keyboard.type("gha");
  await expect(page.getByRole("option", { name: "Ghana" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ghana");
  await to(/^New tariff, dollars a kilo/);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("1");
  await expect(page).toHaveURL(/GHA\.duty\.0p-1kg/);
  await to(/^New tariff, dollars a kilo/); // the line under the box
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/GHA\.duty\.0p-1\.05kg/);
  await to(/^How fast buyers walk away/);
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/buyers=0\.9#page$/); // the skip link's
  await to(/^Reset to today/);
  await page.keyboard.press("Enter");
  await expect(lead(page)).toHaveText(/^Ghana bought .* Nothing is changed yet\.$/);
});

test("a name typed fast on a slow computer is still picked", async ({ page }) => {
  await lab(page);
  await ready(page);
  const slow = await page.context().newCDPSession(page);
  await slow.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await pick(page, "Who changes the rules?").focus();
  await page.keyboard.type("gha");
  await page.keyboard.press("Enter"); // before the search box has the focus
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ghana");
});

test("the answer stays at the top of a phone and leads to the rest", async ({ page, isMobile }) => {
  await lab(page);
  const pinned = page.locator(".pinned");
  if (!isMobile) return expect(pinned).toBeHidden();
  await line(page, "How fast buyers walk away").scrollIntoViewIfNeeded();
  await expect(pinned).toBeInViewport();
  await expect(pinned).toHaveText(/^Model: Kenya buys [\d,]+ tonnes, down \d+%Go to the results$/);
  await pinned.tap();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(lead(page)).toBeInViewport();
});

test("a model that does not load says so and tries again", async ({ page, quiet }) => {
  await page.route("**/data/yearly.json", (r) => r.abort());
  await page.route("**/data/flows/**", (r) => r.abort());
  await page.goto("./lab/");
  await expect(page.getByRole("alert")).toHaveText(/The model did not load\. Check your connection and try again\./);
  await page.unroute("**/data/flows/**");
  await page.unroute("**/data/yearly.json");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(lead(page)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  quiet.length = 0;
});
