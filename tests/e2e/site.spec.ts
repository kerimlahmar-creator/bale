// The site as files in a subfolder: five addresses, and what happens when data is missing.
import { accessible, expect, globe, noSideways, open, test } from "./test.ts";

for (const [folder, link] of [["", "Globe"], ["lab/", "Policy lab"], ["rwanda/", "Rwanda"], ["scorecard/", "Scorecard"], ["method/", "Method"]] as const) {
  test(`/bale/${folder} opens directly`, async ({ page }) => {
    const reply = await page.goto(`./${folder}`);
    expect(reply!.status()).toBe(200);
    await expect(page.locator("main")).not.toBeEmpty();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const here = page.getByRole("navigation", { name: "Pages" }).locator("[aria-current=page]");
    await expect(here).toHaveAttribute("href", folder ? `../${folder}` : "./");
    await expect(here).toContainText(link.split(" ").at(-1)!, { ignoreCase: true });
    await noSideways(page);
    await accessible(page);
  });
}

test("the links lead from page to page, and Skip leads past them", async ({ page }) => {
  await page.goto("./method/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the page" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Globe" }).click();
  await expect(page.locator(".lead")).toContainText("Rwanda bought");
  expect(new URL(page.url()).pathname).toBe("/bale/");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("says why there is nothing to see", async ({ page, quiet }) => {
    await page.goto("./");
    await expect(page.locator("noscript p")).toBeInViewport(); // getByText skips noscript
    quiet.length = 0; // Chrome warns that the data it was told to fetch early is not used
  });
});

test("says so when the data does not load, and tries again", async ({ page, quiet }) => {
  let broken = true;
  await page.route("**/data/**", (route) => (broken ? route.abort() : route.continue()));
  await page.goto("./");
  await expect(page.getByRole("alert")).toContainText("The trade data did not load. Check your connection and try again.");
  await accessible(page);
  broken = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".lead")).toContainText("Rwanda bought");
  expect(quiet.length).toBeGreaterThan(0); // the failures were real
  quiet.length = 0;
});

test("the map can fail and be loaded again, and the arrows are there without it", async ({ page, quiet }) => {
  let broken = true;
  await page.route("**/data/world.json*", (route) => (broken ? route.abort() : route.continue()));
  await open(page);
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("The map did not load. Check your connection and try again.");
  await expect(page.locator(".globe-name", { hasText: "China" })).toBeVisible();
  broken = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).toHaveCount(0);
  await expect(globe(page)).toBeVisible();
  quiet.length = 0;
});

test("says so when a download never ends, and still uses it if it does", async ({ page }) => {
  await page.clock.install();
  let arrive = () => {};
  const held = new Promise<void>((done) => (arrive = done));
  await page.route("**/data/yearly.json*", async (route) => (await held, route.continue()));
  await page.goto("./");
  await expect(page.getByText("Loading the trade data.")).toBeAttached();
  await page.clock.runFor(14_000);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.clock.runFor(2000);
  await expect(page.getByRole("alert")).toContainText("This is taking long. You can keep waiting, or try again.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  arrive();
  await expect(page.locator(".lead")).toContainText("Rwanda bought");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a year that arrives late does not replace the one picked since", async ({ page }) => {
  let arrive = () => {};
  const held = new Promise<void>((done) => (arrive = done));
  await page.route("**/data/flows/2008.bin*", async (route) => (await held, route.continue()));
  await open(page, "?place=KEN&years=2009");
  await page.getByRole("slider").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/years=2008/);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/years=2009/);
  const late = page.waitForResponse("**/data/flows/2008.bin*");
  arrive();
  await (await late).finished();
  await page.waitForTimeout(300); // longer than it takes to draw a year that has arrived
  await expect(page.locator(".lead")).toContainText("in 2009");
});

test("a page that breaks says so, instead of loading for ever", async ({ page, quiet }) => {
  await page.route("**/data/rwanda.json*", (route) => route.fulfill({ json: {} }));
  await page.goto("./rwanda/");
  await expect(page.getByRole("alert")).toHaveText("This page stopped working. Reload it. If that doesn’t help, your browser may be too old for it.");
  await accessible(page);
  // The same for a page whose own script does not come.
  await page.route("**/assets/method-*.js", (route) => route.abort());
  await page.goto("./method/");
  await expect(page.getByRole("alert")).toHaveText("This page did not load. Check your connection and reload it. If that doesn’t help, your browser may be too old for it.");
  expect(quiet.length).toBeGreaterThan(0);
  quiet.length = 0;
});

// Phones that stop at iOS 16 have none of these. A script in a page can't take them away from the model's own worker,
// but the type checker knows none of them either.
test("needs nothing that a phone from 2017 lacks", async ({ page }) => {
  await page.addInitScript(() => {
    const gone: [object, string[]][] = [
      [Map, ["groupBy"]],
      [Object, ["groupBy"]],
      [Promise, ["withResolvers", "try"]],
      [Array, ["fromAsync"]],
      [Set.prototype, ["union", "intersection", "difference", "symmetricDifference", "isSubsetOf", "isSupersetOf", "isDisjointFrom"]],
      [Object.getPrototypeOf(Object.getPrototypeOf([].values())) as object, ["map", "filter", "take", "drop", "flatMap", "reduce", "toArray", "forEach", "some", "every", "find"]],
      [URL, ["canParse", "parse"]],
      [AbortSignal, ["any"]],
      [Element.prototype, ["checkVisibility"]],
      [HTMLElement.prototype, ["showPopover", "hidePopover", "togglePopover"]],
      [Document.prototype, ["startViewTransition"]],
    ];
    for (const [of, names] of gone) for (const name of names) delete (of as Record<string, unknown>)[name];
  });
  for (const address of ["", "?place=world", "lab/", "rwanda/", "scorecard/", "method/"]) {
    await page.goto(`./${address}`);
    await expect(page.locator(".lead, .step, .verdicts, h1:not(.unseen)").first(), address).toBeVisible();
    await expect(page.getByText("stopped working")).toHaveCount(0);
  }
});

test("keeps the old numbers when one year does not load", async ({ page, quiet }) => {
  await open(page, "?place=KEN&years=2023");
  await page.route("**/data/flows/**", (route) => route.abort());
  await page.getByRole("slider").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("alert")).toContainText("The data for 2022 did not load.");
  await expect(page.locator(".lead")).toContainText("in 2023");
  await page.unroute("**/data/flows/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".lead")).toContainText("in 2022");
  quiet.length = 0;
});

// Windows paints over backgrounds and shadows then, on black or on white.
test("keeps its drawings, and which choice is on, in high contrast", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  const css = (selector: string, name: string) => page.locator(selector).first().evaluate((e, n) => getComputedStyle(e).getPropertyValue(n), name);
  await open(page, "lab/");
  for (const drawing of [".bale svg", ".globe svg, .globe canvas", ".key .wire"]) expect(await css(drawing, "forced-color-adjust")).toBe("none");
  for (const drawing of [".bale svg", ".key .wire"]) expect(await css(drawing, "background-color")).toBe("rgb(255, 255, 255)");
  for (const on of [".either [data-pressed]", "nav [aria-current]"]) expect(await css(on, "border-bottom-width")).toBe("5px");
  await open(page, "scorecard/");
  expect(await css(".doubling svg", "background-color")).toBe("rgb(255, 255, 255)");
});

test("moves nothing by itself when someone asks for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(globe(page)).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
