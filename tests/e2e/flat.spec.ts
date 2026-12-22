// The same page in a browser that has no WebGL.
import { accessible, expect, globe, open, test } from "./test.ts";

test.use({ launchOptions: { args: ["--disable-gpu", "--disable-3d-apis"] } });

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
