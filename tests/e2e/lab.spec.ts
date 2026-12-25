// The policy lab in a real browser: the form, the answer and its range, links, and everything by keyboard.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { LAB_YEARS } from "../../src/model/base.ts";
import { MIDDLE } from "../../src/model/draws.ts";
import { countries, labDuties, loadBase } from "../../src/model/node.ts";
import { outcomeOf } from "../../src/model/outcome.ts";
import { decode } from "../../src/model/scenario.ts";
import { policyFor, solve } from "../../src/model/solve.ts";
import { CASES } from "../../src/site/pages/lab/cases.ts";
import { accessible, expect, globe, noSideways, open, scrolled, test } from "./test.ts";

test.describe.configure({ timeout: 120_000 });

const base = loadBase(LAB_YEARS, labDuties);
/** The tonnes Kenya bought in a year before any change, and how the page writes them. */
const bought = base.tonnes.reduce((sum, tonnes, r) => (base.ids[base.to[r]!] === "KEN" ? sum + tonnes : sum), 0);
const BOUGHT = Math.round(bought).toLocaleString("en-US");

const lab = (page: Page, link = "") => open(page, `lab/${link}`);
const lead = (page: Page) => page.locator(".lead");
const range = (page: Page) => page.locator(".spread p").first();
/** The range is 400 runs of the model. On a busy computer that takes a while. */
const ready = (page: Page) => expect(range(page)).toHaveText(/other plausible numbers|your guess is exactly right/i, { timeout: 60_000 });
const pick = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });
const box = (page: Page, name: string) => page.getByRole("textbox", { name });
const line = (page: Page, name: string) => page.getByRole("slider", { name });
/** The tonnes in a sentence such as "71,500 tonnes a year, down 61% from 185,363". */
const tonnes = async (page: Page) => (await lead(page).innerText()).match(/[\d,]{4,}/g)!.map((x) => Number(x.replaceAll(",", "")));

/** The lines that stay on top of a small screen: the answer over the form, and the question over the answer. */
const toResults = (page: Page) => page.getByRole("button", { name: /Results$/ });
const toQuestion = (page: Page) => page.getByRole("button", { name: /Change it$/ });

async function choose(page: Page, field: string, typed: string, name: string): Promise<void> {
  await pick(page, field).click();
  await page.getByRole("searchbox", { name: /^Search countries/ }).fill(typed);
  await page.getByRole("option", { name, exact: true }).click();
}

test("on a phone, Back closes a menu, and a menu that was closed otherwise loses nothing", async ({ page, isMobile }) => {
  test.skip(!isMobile, "A desktop shows the page beside its menus");
  await page.goto("./method/");
  await lab(page);
  const cases = page.getByRole("listbox", { name: "Start from" });
  await pick(page, "Start from").click();
  await expect(cases).toBeVisible();
  await page.goBack();
  await expect(cases).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");

  // The address of a case about the same country is written a moment later than the menu closes.
  await pick(page, "Start from").click();
  await page.getByRole("option", { name: "Kenya bans used clothes" }).click();
  await expect(page).toHaveURL(/KEN\.ban/);
  await expect(pick(page, "Start from")).toHaveText("Kenya bans used clothes");
  await page.goBack();
  await expect(page).toHaveURL(/method/);
});

test("opens on the first case, already worked out", async ({ page, isMobile }) => {
  await lab(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
  await expect(lead(page)).toHaveText(new RegExp(`^At this tariff, the model says Kenya would buy [\\d,]+ tonnes a year, down \\d+% from ${BOUGHT}\\.$`));
  await expect(range(page)).toHaveText(/^Working out the range|^With other/);
  await ready(page);
  await expect(page).toHaveTitle("Bale policy lab: Kenya");
  await expect(globe(page)).toBeVisible();
  await expect(page.locator(".gains tbody tr")).toHaveCount(8);
  await expect(page.locator(".gains tfoot")).toHaveText(/^\d+ others\+[\d,]+\st$/);
  await expect(page.getByText(`These ${isMobile ? 8 : 12} routes grow most`)).toHaveText(/with \d+% of all the growth\.$/);
  await expect(page.getByText("The own customs of Angola (2022) and")).toHaveText(/ have less than half of what the model starts from, so their numbers may be too large\.$/);
  // On the other pages "what happened" is the result. Here the first bale is what came before the change.
  await expect(page.getByText("Before, 2021 to 2023")).toBeVisible();
  await expect(page.getByText("What happened")).toHaveCount(0);
  // The model's range is dashed, as everything it says.
  await expect(page.locator(".spread path[stroke-dasharray]")).toHaveCount(1);
  expect(new URL(page.url()).search).toBe("");
  await noSideways(page);
  await accessible(page);
});

for (const { is, code } of [
  { is: "a loss", code: "KEN.duty.0p-2.5kg.sum.general" },
  { is: "a gain", code: "KEN.duty.0p-0kg.sum" },
]) {
  test(`every table says what the model found: ${is}`, async ({ page }) => {
    // The model's own answer, worked out here from the same files.
    const policy = policyFor(base, decode(code, countries.map((c) => c.id)));
    const { importers, exporters } = outcomeOf(base, policy, solve(base, policy, MIDDLE), MIDDLE);
    const kenya = importers.find((c) => c.id === "KEN")!;
    const three = (x: number) => Number(x.toPrecision(3));
    const million = (x: number) => three(x / 1000);
    const percent = (times: number) => (Math.abs(times - 1) < 0.0995 ? +((times - 1) * 100).toFixed(1) : three(Math.round((times - 1) * 100)));

    await lab(page, `?v=1&do=${code}`);
    await ready(page);
    expect(await tonnes(page)).toEqual([three(kenya.tonnes.after), Math.round(kenya.tonnes.before)]);
    /** The numbers in a row, with their signs. */
    const numbers = async (name: string) => {
      const cells = await page.getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) }).getByRole("cell").allTextContents();
      return cells.map((cell) => (cell.match(/[−+]?\$?\d[\d,.]*/g) ?? []).map((x) => Number(x.replace("−", "-").replace(/[$,+]/g, ""))));
    };
    for (const [name, before, after] of [
      ["Value of imports, before freight", [million(kenya.value.before)], million(kenya.value.after)],
      ["Tariff collected", [million(kenya.revenue.before)], million(kenya.revenue.after)],
      ["Price at the border, tariff included", undefined, percent(kenya.borderPrice)],
      ["Buyers’ gain or loss", undefined, million(kenya.buyers)],
      ["Sellers’ gain or loss, worldwide", undefined, million(exporters.reduce((sum, c) => sum + c.sellers, 0))],
    ] as const) {
      const cells = await numbers(name);
      const range = cells.pop();
      expect(cells, name).toEqual(before ? [before, [after]] : [[after]]); // a change has no column for what was before
      expect(range![0]!, name).toBeLessThanOrEqual(after);
      expect(range!.at(-1)!, name).toBeGreaterThanOrEqual(after);
    }
    expect((await numbers("Price in shops"))[0]).toEqual([percent(kenya.shopPrice)]);
    // Who buys more when Kenya buys less, and who buys less when it buys more.
    const growth = (c: { tonnes: { before: number; after: number } }) => c.tonnes.after - c.tonnes.before;
    const [most] = importers.filter((c) => c.id !== "KEN").sort((a, b) => Math.sign(growth(kenya)) * (growth(a) - growth(b)));
    const first = page.locator(".gains tbody tr").first();
    await expect(first.getByRole("rowheader")).toHaveText(countries.find((c) => c.id === most!.id)!.name);
    await expect(first.getByRole("cell")).toHaveText(`${growth(most!) < 0 ? "−" : "+"}${Math.abs(three(growth(most!))).toLocaleString("en-US")}\u00A0t`);
  });
}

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
  await expect(page.locator(".spread p:not(.note, .unseen)")).toHaveText([/^If your guess is exactly right: [\d,]+ to [\d,]+ tonnes\.$/, /^With the model’s own guesses: [\d,]+ to [\d,]+ tonnes\.$/]);
  await expect(page).toHaveURL(/&buyers=1\.6$/);
});

test("a guess of the reader's own keeps every table on the narrowest phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Only for phones");
  await page.setViewportSize({ width: 320, height: 640 });
  await lab(page);
  await page.locator(".slide-control input").last().press("PageDown");
  await expect(page.getByRole("columnheader", { name: "Range, if your guess is right" })).toHaveCount(2); // amounts and changes
  await expect(page.locator(".money td").last()).toHaveText(/ to /);
  await noSideways(page);
});

test("the slider reaches a tariff beyond its usual end, and keeps its length while it moves", async ({ page }) => {
  await lab(page, "?v=1&do=KEN.duty.0p-2.5kg.sum.general");
  const [tariff, slider, ends] = [box(page, "New tariff, % of the price"), line(page, "New tariff, % of the price"), page.locator(".rule-part .slide-end")];
  // $2.50 a kilo is far more than the clothes cost, and the same tariff in percent is beyond 100%.
  await page.getByRole("button", { name: "%", exact: true }).click();
  const value = Number(await tariff.inputValue());
  expect(value).toBeGreaterThan(100);
  const end = Math.ceil(value / 50) * 50;
  await expect(slider).toHaveValue(String(value));
  await expect(ends.last()).toHaveText(`${end}%`);
  await slider.press("ArrowLeft");
  await expect(tariff).toHaveValue(String(value - 1));
  for (let n = 0; n < 20; n++) await slider.press("PageDown");
  expect(Number(await tariff.inputValue())).toBeLessThan(100);
  await expect(ends.last()).toHaveText(`${end}%`);
  await tariff.fill("60");
  await expect(ends.last()).toHaveText("100%");
  await tariff.fill("400");
  await expect(ends.last()).toHaveText("400%");
  await expect(slider).toHaveValue("400");
});

test("the line of one part of a tariff stays as long as it is while the other part moves", async ({ page }) => {
  await lab(page, "?v=1&do=KEN.duty.250p-2.5kg.sum.general");
  const [percent, dollars] = [line(page, "New tariff, % of the price"), line(page, "New tariff, dollars a kilo")];
  const end = page.locator(".rule-part").first().locator(".slide-end").last();
  await expect(end).toHaveText("250%");
  for (let n = 0; n < 20; n++) await percent.press("PageDown");
  await expect(percent).toHaveValue("50");
  await expect(end).toHaveText("250%");
  await dollars.press("ArrowRight");
  await dollars.press("PageUp");
  await box(page, "New tariff, dollars a kilo").fill("1");
  await page.getByRole("button", { name: "The higher one" }).click();
  await expect(percent).toHaveValue("50");
  await expect(end).toHaveText("250%");
});

test("a mouse can take the handle by its middle, also where the old tariff's tick stands", async ({ page }) => {
  await lab(page, "?v=1&do=UGA.duty.50p-0kg.sum.general");
  const slider = line(page, "New tariff, % of the price");
  await expect(slider).toHaveValue("50");
  await page.locator(".slide-control").first().scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await page.locator(".slide-thumb").first().boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 40, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(55);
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
    /** The line in the middle of the screen, so that there is room to scroll both ways. */
    const middle = async () => {
      await slider.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
      const { y, height } = (await slider.boundingBox())!;
      return y + height / 2;
    };
    for (const [x, far] of [[290, -200], [60, -160], [290, 150]] as const) {
      const y = await middle();
      const before = await scrolled(page);
      await swipe(page, [x, y], [x + 5, y + far]);
      expect(Math.abs((await scrolled(page)) - before)).toBeGreaterThan(80); // it did scroll
      await expect(slider).toHaveValue(value);
    }
    await expect(lead(page)).toHaveText(sentence!);

    // Sideways, the finger has the handle, and the page stays where it is.
    const y = await middle();
    const before = await scrolled(page);
    await swipe(page, [120, y], [300, y + 10]);
    await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(Number(value));
    expect(await scrolled(page)).toBe(before);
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

test("a case fills in the form, and is named only while nothing differs from it", async ({ page }) => {
  await lab(page);
  await pick(page, "Start from").click();
  await expect(page.getByRole("option")).toHaveCount(CASES.length);
  await page.getByRole("option", { name: "Uganda’s new levy" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uganda");
  await expect(lead(page)).toHaveText(/Uganda would buy/);
  const [tariff, buyers] = [box(page, "New tariff, % of the price"), line(page, "How fast buyers walk away")];
  const source = page.getByRole("link", { name: "Uganda Revenue Authority" });
  const isTheCase = async (is: boolean) => {
    await expect(pick(page, "Start from")).toHaveText(is ? "Uganda’s new levy" : "Your own change");
    await expect(source).toHaveCount(is ? 1 : 0);
  };
  await expect(tariff).toHaveValue("65");
  await isTheCase(true);

  // One other number, and it is the reader's own. The same number again, typed by hand, and it is the case again.
  await tariff.fill("80");
  await expect(page).toHaveURL(/UGA\.duty\.80p/);
  await isTheCase(false);
  await tariff.fill("65");
  await isTheCase(true);
  await buyers.press("ArrowRight");
  await isTheCase(false);
  await buyers.press("ArrowLeft");
  await isTheCase(true);

  // Another country is another step. Back undoes it, and Forward does it again.
  await choose(page, "Who changes the rules?", "tanz", "Tanzania");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tanzania");
  await isTheCase(false);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Uganda");
  await expect(tariff).toHaveValue("65");
  await isTheCase(true);
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tanzania");

  // A link to a case is the case, and the rules that it starts from are nobody's change.
  await lab(page, "?v=1&do=KEN.ban");
  await expect(pick(page, "Start from")).toHaveText("Kenya bans used clothes");
  await page.getByRole("button", { name: "Reset to the 2023 rules" }).click();
  await expect(pick(page, "Start from")).toHaveText("The 2023 rules");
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
  await expect(lead(page)).toHaveText(`With this ban, the model says Kenya would buy no used clothes, instead of ${BOUGHT} tonnes a year.`);
  await expect(range(page)).toHaveText("Other plausible numbers give the same answer.");
  await expect(page.getByText("The model takes a ban at its word")).toBeVisible();
  await expect(page.getByText("Price at the border")).toHaveCount(0); // nobody pays one
  await accessible(page);
});

test("a tariff that was set is still there after a look at a ban", async ({ page }) => {
  await lab(page);
  const tariff = box(page, "New tariff, dollars a kilo");
  await tariff.fill("1.5");
  await tariff.press("Enter");
  await expect(page).toHaveURL(/KEN\.duty\.0p-1\.5kg/);
  await ready(page);
  const said = await lead(page).textContent();
  await page.getByRole("button", { name: "Ban", exact: true }).click();
  await expect(lead(page)).toContainText("would buy no used clothes");
  await page.getByRole("button", { name: "Tariff", exact: true }).click();
  await expect(lead(page)).toHaveText(said!);
  await expect(page).toHaveURL(/KEN\.duty\.0p-1\.5kg/);
});

test("a seller's change is about the seller", async ({ page }) => {
  await lab(page);
  await page.getByRole("button", { name: "Other", exact: true }).click();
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
  await expect(members.locator("tbody tr").first()).toHaveText(new RegExp(`^Kenya${BOUGHT}\\st[\\d,]+\\st[\\d,]+ to [\\d,]+\\st$`));
  await page.getByRole("button", { name: "Take out Rwanda" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Burundi and 3 others");
  await expect(page.getByText("Don’t trust")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Take out Tanzania" })).toBeFocused();
  await noSideways(page);
  await accessible(page);
  // One that the records have nothing for is not in the table, and the page says which.
  await expect(page.getByText(/ha(s|ve) no row/)).toHaveCount(0);
  await choose(page, "Who changes the rules?", "sub-saharan", "Sub-Saharan Africa");
  await expect(lead(page)).toHaveText(/^If all 50 charged this tariff,/);
  await expect(page.getByRole("button", { name: "Show all 49", exact: true })).toBeVisible();
  await expect(page.getByText("Mayotte has no row: the records have nothing that it bought from 2021 to 2023.")).toBeVisible();
});

test("Rwanda comes with a warning above its answer", async ({ page }) => {
  await lab(page, "?v=1&do=RWA.duty.0p-1kg.sum.general");
  const warning = page.getByText("Don’t trust this answer.");
  await expect(warning).toBeVisible();
  await expect(page.locator(".warning")).toHaveText(/\d+% of the used clothes it brought in from 2021 to 2023 went on to DR Congo/);
  expect((await warning.boundingBox())!.y).toBeLessThan((await lead(page).boundingBox())!.y);
  await expect(page.locator(".pinned").first()).toHaveText(/^Not to be trusted/);
});

test("another change asks who makes it, and up to three stand under each other", async ({ page }) => {
  await lab(page);
  const add = pick(page, "Add another change");
  const who = page.getByRole("searchbox", { name: "Who else changes the rules?" });
  const sentence = await lead(page).textContent();
  await add.click();
  await expect(who).toBeVisible();
  // Until somebody is picked, there is no other change.
  await expect(page.getByText("Change 2 of 2")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(who).toHaveCount(0);
  await expect(lead(page)).toHaveText(sentence!);
  expect(new URL(page.url()).search).toBe("");

  const another = async (typed: string, name: string) => {
    await add.click();
    await who.fill(typed);
    await page.getByRole("option", { name, exact: true }).click();
  };
  await another("nigeria", "Nigeria");
  await expect(page.getByText("Change 2 of 2")).toBeVisible();
  await expect(pick(page, "Who changes the rules?")).toHaveText("Nigeria");
  await expect(pick(page, "Who changes the rules?")).toBeFocused();
  await page.getByRole("button", { name: "Ban", exact: true }).click();
  const both = /^With these changes, the model says Kenya and Nigeria would buy/;
  await expect(lead(page)).toHaveText(both);
  // Back takes it away and stays in the lab. Forward brings it back.
  await expect(page).toHaveURL(/_NGA\.ban/);
  await page.goBack();
  await expect(page.getByText("Change 2 of 2")).toHaveCount(0);
  await expect(lead(page)).toHaveText(sentence!);
  await page.goForward();
  await expect(lead(page)).toHaveText(both);
  await another("ghana", "Ghana");
  await expect(add).toHaveCount(0);
  await page.getByRole("button", { name: "Edit change 1" }).click();
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue("2.50");
  await accessible(page);
  await page.getByRole("button", { name: "Remove change 3" }).click();
  await page.getByRole("button", { name: "Remove change 2" }).click();
  await expect(add).toBeFocused();
  await expect(lead(page)).toHaveText(/^At this tariff, the model says Kenya would buy/);
});

test("reset goes back to the 2023 rules, and a rule can have two parts", async ({ page }) => {
  await lab(page);
  await page.getByRole("button", { name: "Reset to the 2023 rules" }).click();
  await expect(lead(page)).toHaveText(`Kenya bought ${BOUGHT} tonnes a year. Nothing is changed yet.`);
  await expect(box(page, "New tariff, % of the price")).toHaveValue("35");
  await expect(box(page, "New tariff, dollars a kilo")).toHaveValue("0.20");
  await expect(page.getByText("They pay 35% of the price or $0.20 a kilo, whichever is higher.")).toBeVisible();
  await expect(page.locator(".globe")).toHaveCount(0);
  await page.getByRole("button", { name: "Only charge a %" }).click();
  await expect(box(page, "New tariff, dollars a kilo")).toHaveCount(0);
  await page.getByRole("checkbox", { name: "End trade deals too" }).click();
  await expect(page).toHaveURL(/do=KEN\.duty\.35p-0kg\.sum$/);
  await expect(lead(page)).toHaveText(/^At this tariff, the model says Kenya would/);
});

test("countries with different tariffs each go back to their own, until one is set for all of them", async ({ page }) => {
  await lab(page, "?v=1&do=KEN-RWA.duty.60p-0kg.sum.general&buyers=1.4");
  await expect(lead(page)).toHaveText(/^If both charged this tariff, the model says Kenya and Rwanda would buy/);
  const reset = page.getByRole("button", { name: "Reset to the 2023 rules" });
  await reset.click();
  const asNow = /^Kenya and Rwanda bought [\d,]+ tonnes a year\. Nothing is changed yet\.$/;
  await expect(lead(page)).toHaveText(asNow);
  await expect(page).toHaveURL(/\?v=1&do=KEN-RWA\.today$/);
  await expect(pick(page, "Start from")).toHaveText("The 2023 rules");
  await expect(page.getByText("In 2023 they charged different tariffs: 35% or $0.20 a kilo in Kenya and $2.50 a kilo in Rwanda.")).toBeVisible();
  await expect(page.locator(".globe")).toHaveCount(0);
  await expect(reset).toBeDisabled();
  await accessible(page);
  await page.reload();
  await expect(lead(page)).toHaveText(asNow);

  await page.getByRole("button", { name: "Set one tariff for both" }).press("Enter");
  await expect(lead(page)).toHaveText(/^If both charged this tariff, the model says Kenya and Rwanda would buy/);
  await expect(line(page, "New tariff, % of the price")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(box(page, "New tariff, % of the price")).toHaveValue("36");
  await expect(page).toHaveURL(/do=KEN-RWA\.duty\.36p-0\.2kg\.max\.general$/);
  // The keyboard only goes to the slider when the button has asked for it.
  await page.getByRole("button", { name: "Ban", exact: true }).click();
  const tariff = page.getByRole("button", { name: "Tariff", exact: true });
  await tariff.press("Enter");
  await expect(box(page, "New tariff, % of the price")).toHaveValue("36");
  await expect(tariff).toBeFocused();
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

test("an answer for a group says what one number hides", async ({ page }) => {
  await lab(page, "?v=1&do=NGA-ZAF-GHA.duty.35p-0kg.sum");
  await expect(page.getByText(/^For one of these countries this is a cut\. The model has it buying [\d,]+ tonnes more a year, and the others buying [\d,]+ tonnes less\.$/)).toBeVisible();
  await expect(page.getByText(/^On paper, used clothes are banned or need a permit in Nigeria and South Africa, so a tariff may decide little there\. /)).toBeVisible();
  await expect(page.getByText("Nigeria’s own customs have less than half of what the model starts from in 2021 to 2023, so its number may be too large.")).toBeVisible();
  await expect(page.getByText(/Tariff collected is worked out, before the change too: /)).toBeVisible();
  await accessible(page);
  await noSideways(page);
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
  expect(text).toContain(`\nKenya,KEN,buyer,${+bought.toFixed(3)},0,0,0\n`);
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
  await to(/^Reset to the 2023 rules/);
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

test("on a phone, each half of the page keeps a line about the other on top", async ({ page, isMobile }) => {
  test.skip(!isMobile, "larger screens show both");
  await lab(page);
  await ready(page);
  const [answer, question] = [toResults(page), toQuestion(page)];
  await expect(answer).toHaveAccessibleName(/^Model: Kenya buys [\d,]+ tonnes, down \d+% Results$/);
  // The other countries have words of their own in the drawing. "Elsewhere" is a region in its key.
  await expect(page.locator(".bales-drawn").getByText("To others")).toBeVisible();
  /** The model's bale in the small drawing. It is as long as its last corner is far to the right. */
  const small = answer.locator("svg").nth(1).locator("clipPath path");
  for (const slider of await page.locator(".slide-control").all()) {
    await slider.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(answer).toBeInViewport({ ratio: 1 });
    const [bar, handle] = [(await answer.boundingBox())!, (await slider.boundingBox())!];
    expect(handle.y).toBeGreaterThan(bar.y + bar.height); // the bar is not over it
    const [name, bale] = [await answer.textContent(), await small.getAttribute("d")];
    await slider.locator("input").press("PageDown");
    await expect(answer).not.toHaveText(name!);
    await expect(small).not.toHaveAttribute("d", bale!);
  }
  await answer.tap();
  await expect(lead(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("The model has not been shown to work.")).toBeInViewport({ ratio: 1 });
  await expect(question).toBeInViewport({ ratio: 1 });
  await expect(answer).not.toBeInViewport({ ratio: 0.05 }); // a part of a pixel can be
  await expect(question).toHaveAccessibleName("Tariff of $2.00 a kilo in Kenya Change it");
  // It is still there further down, and it leads back.
  await page.getByRole("heading", { name: "Money" }).evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  await question.tap();
  await expect(pick(page, "Start from")).toBeInViewport({ ratio: 1 });
  await expect(answer).toBeInViewport({ ratio: 1 });
});

for (const [width, height] of [[1280, 800], [1440, 789], [1920, 970], [820, 1180]] as const) {
  test(`the form, the answer and how far to trust it share one screen: ${width} by ${height}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone has no room for that");
    await page.setViewportSize({ width, height });
    await lab(page);
    await ready(page);
    const [tariff, buyers] = [page.locator(".slide-control").first(), page.locator(".slide-control").last()];
    const parts = [tariff, buyers, page.getByRole("button", { name: "Reset to the 2023 rules" }), lead(page), page.getByText("The model has not been shown to work.")];
    for (const part of parts) await expect(part).toBeInViewport({ ratio: 1 });
    // On a tablet held upright, the end of the second bale can be further down.
    await expect(page.locator(".bales-drawn")).toBeInViewport({ ratio: width < 1000 ? 0.7 : 1 });
    if (width >= 1600) await expect(globe(page)).toBeInViewport({ ratio: 1 });
    // Nothing has a scroll bar of its own.
    const scrolls = (all: Element[]) => all.filter((e) => e.scrollHeight > e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY)).length;
    expect(await page.locator(".lab, .lab *").evaluateAll(scrolls)).toBe(0);
    await noSideways(page);
  });
}

test("in a window lower than the form, its lower end stays in view", async ({ page, isMobile }) => {
  test.skip(isMobile, "the form scrolls away there");
  await page.setViewportSize({ width: 1280, height: 560 });
  await lab(page);
  await ready(page);
  await page.getByRole("heading", { name: "Money" }).evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
  await expect(page.locator(".slide-control").last()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Reset to the 2023 rules" })).toBeInViewport({ ratio: 1 });
  // The keyboard brings its upper end back.
  await pick(page, "Start from").focus();
  await expect(pick(page, "Start from")).toBeInViewport({ ratio: 1 });
});

test("says so when it can't tell whether the start is to be trusted", async ({ page, quiet }) => {
  const doubt = page.getByText("may be a mistake in the records");
  const unknown = page.getByText("The records of each year did not load, so this page can’t say whether the years that the model starts from can be trusted.");
  const link = "lab/?v=1&do=TJK.duty.50p-0kg.sum.general";
  await page.goto(`./${link}`);
  await ready(page);
  await expect(doubt).toBeVisible();
  await expect(unknown).toHaveCount(0);
  await page.route("**/data/yearly.json*", (r) => r.abort());
  await page.goto(`./${link}`);
  await expect(unknown).toBeVisible();
  await expect(doubt).toHaveCount(0);
  quiet.length = 0;
});

test("a model that does not load says so and tries again", async ({ page, quiet }) => {
  await page.route("**/data/yearly.json*", (r) => r.abort());
  await page.route("**/data/flows/**", (r) => r.abort());
  await page.goto("./lab/");
  await expect(page.getByRole("alert")).toHaveText(/The model did not load\. Check your connection and try again\./);
  await page.unroute("**/data/flows/**");
  await page.unroute("**/data/yearly.json*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(lead(page)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  quiet.length = 0;
});
