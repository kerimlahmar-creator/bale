// The same page in a browser that has no WebGL.
import { accessible, expect, globe, open, test } from "./test.ts";

test.use({ launchOptions: { args: ["--disable-gpu", "--disable-3d-apis"] } });

test("an arrow says what it is, and never opens the country under it", async ({ page, isMobile }) => {
  await open(page);
  await expect(globe(page, "flat")).toBeVisible();
  await page.waitForTimeout(1200); // it turns once
  // Here the arrows are paths, so the page can say where they are. China's is the widest.
  const [x, y] = await page.locator('.globe svg path[stroke="var(--tarp)"]').evaluateAll((all) => {
    const width = (p: Element) => Number(p.getAttribute("stroke-width"));
    const widest = (all as SVGPathElement[]).reduce((a, b) => (width(b) > width(a) ? b : a));
    const at = widest.getPointAtLength(widest.getTotalLength() / 2).matrixTransform(widest.getScreenCTM()!);
    return [at.x, at.y];
  }) as [number, number];
  const tip = page.locator(".globe .tip");
  const press = () => (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  if (!isMobile) await page.mouse.move(x, y);
  else await press();
  await expect(tip).toHaveText(/^China to Rwanda[\d,]+ tonnes in 2017, \d+% of the total\. China’s own list has little or nothing of it\.$/);
  await expect(page.locator("tr[data-marked]")).toHaveText(/^China/);
  await expect(page.locator(".bale").last().locator(".fold:not([data-faded])")).toHaveCount(1);
  await press();
  await expect(tip).toHaveCount(isMobile ? 0 : 1); // a second tap puts it away
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda");
});

test("the flat globe takes over", async ({ page, isMobile }) => {
  await open(page);
  await expect(globe(page, "flat")).toBeVisible();
  await expect(page.locator(".globe-name", { hasText: "China" })).toBeVisible();
  // The land has arrived: a path long enough to be the coasts of the world.
  const longest = () => page.locator(".globe svg path").evaluateAll((all) => Math.max(...all.map((p) => p.getAttribute("d")?.length ?? 0)));
  await expect.poll(longest).toBeGreaterThan(10_000);
  expect(await page.locator(".globe canvas").count()).toBe(0);
  await accessible(page);
  if (isMobile) return;
  // It turns too.
  await page.waitForTimeout(800);
  const box = (await globe(page, "flat").boundingBox())!;
  const place = () => page.locator(".globe-name").first().getAttribute("style");
  const before = await place();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(place).not.toBe(before);
});
