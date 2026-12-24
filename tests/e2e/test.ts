// What every test here checks besides its own subject: nothing in the console, nothing that did not load, and nothing
// asked for from any other site.
import { AxeBuilder } from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

export const test = base.extend<{ quiet: string[] }>({
  /** Problems so far. A test that causes one on purpose empties the list. */
  quiet: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => {
        // Chrome says this about reading a picture back from WebGL, which only happens in tests.
        if (["error", "warning"].includes(m.type()) && !/ReadPixels/.test(m.text())) problems.push(`${m.type()}: ${m.text()}`);
      });
      page.on("pageerror", (e) => problems.push(`error: ${e.message}`));
      page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));
      page.on("request", (r) => /^http/.test(r.url()) && !r.url().startsWith(new URL("/", baseURL).href) && problems.push(`outside: ${r.url()}`));
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Opens a page and waits until its numbers are there. */
export async function open(page: Page, link = ""): Promise<void> {
  await page.goto(`./${link}`);
  await expect(page.locator(".lead, .step").first()).toBeVisible();
}
export const globe = (page: Page, how: "live" | "flat" = "live") => page.locator(`.globe[data-drawn=${how}]`);

/** Where the page is once it no longer coasts. */
export const scrolled = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    for (let last = NaN; last !== scrollY; ) {
      last = scrollY;
      await new Promise((done) => setTimeout(done, 200));
    }
    return scrollY;
  });

export async function noSideways(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
}
export async function accessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}
