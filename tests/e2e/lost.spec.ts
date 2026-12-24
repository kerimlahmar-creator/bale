// The page for a wrong address. GitHub Pages shows the same file for all of them, so it has to find the rest of the site
// by itself: in its folder on GitHub, and at the top of a domain of its own.
import { PAGES } from "../../src/site/pages.ts";
import { accessible, expect, noSideways, test } from "./test.ts";

for (const [what, wrong, root] of [
  ["a wrong address", "/bale/nothing", "/bale/"],
  ["a wrong address inside a page, with a file's name", "/bale/rwanda/2016/july.html?a=b", "/bale/"],
  ["a wrong address on a domain of its own", "http://bale.test/lab/nothing/", "http://bale.test/"],
  ["a wrong address in a copy with another name", "http://someone.github.io/clothes/nothing", "http://someone.github.io/clothes/"],
] as const) {
  test(`${what} says so, and leads to all five pages`, async ({ page, quiet, baseURL }) => {
    // The two sites that don't exist are answered from this one.
    await page.route(/bale\.test|github\.io/, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(root, baseURL!) }) }));
    const reply = await page.goto(wrong);
    expect(reply!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("There is no page at this address");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-weight", "750"); // the site's styles were found
    const links = await page.getByRole("main").getByRole("link").evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
    const start = new URL(root, baseURL).href;
    expect(links).toEqual(PAGES.map((p) => start + p.folder));
    await noSideways(page);
    await accessible(page);
    await page.getByRole("main").getByRole("link", { name: "Method" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("How it works");
    await page.waitForLoadState("networkidle");
    // The address itself was wrong, and nothing else that was asked for.
    expect(quiet.filter((line) => /^\d/.test(line))).toEqual([`404: ${new URL(wrong, baseURL).href}`]);
    quiet.length = 0;
  });
}
