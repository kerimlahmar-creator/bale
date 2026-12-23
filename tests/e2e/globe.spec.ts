// The globe page, the way people use it.
import { readFile } from "node:fs/promises";
import { accessible, expect, globe, noSideways, open, test } from "./test.ts";

test("opens on Rwanda, 2017 against 2015", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle(/Bale/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda");
  await expect(page.locator(".lead")).toHaveText(/^Rwanda bought [\d,]+ tonnes of used clothing in 2017, about half what it bought at its 2015 peak\. By 2022 it was buying [\d,]+ again\. Since 2017 most of it has gone on to DR Congo\.$/);
  await expect(page.locator(".bale-head")).toHaveText([/^2015 [\d,]+ tonnes$/, /^2017 [\d,]+ tonnes$/]);
  await expect(page.getByText("World trade records for 2023 and 2024 leave out most of what Rwanda bought. Rwanda’s own reports have it, and the Rwanda page uses them.")).toBeVisible();
  await expect(globe(page)).toBeVisible();
  await noSideways(page);
});

test("has a large name, and the top of the globe on the first screen", async ({ page, isMobile }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", isMobile ? "68px" : "104px");
  const top = (await page.locator(".globe").boundingBox())!.y + 28; // names have the room above it
  expect(top).toBeLessThan(page.viewportSize()!.height - 24);
  if (isMobile) return;
  const years = (await page.locator(".strip-years").first().boundingBox())!;
  expect(years.y + years.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test("has a film with sound and captions, and fetches none of it before it is played", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await open(page);
  await page.getByRole("link", { name: "Watch Bale in 41 seconds" }).click();
  const film = page.getByRole("region", { name: "Bale in 41 seconds" });
  await expect(film.getByRole("button", { name: "Play" })).toBeInViewport({ ratio: 1 });
  expect(asked.filter((file) => /\.(mp4|vtt)$/.test(file))).toEqual([]);

  await film.getByRole("button", { name: "Play" }).click();
  const video = film.locator("video");
  await expect(video).toBeFocused();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);
  expect(await video.evaluate((v: HTMLVideoElement) => [Math.round(v.duration), v.videoWidth, v.controls, v.muted])).toEqual([41, 1920, true, false]);
  await expect(film.getByRole("button", { name: "Play" })).toHaveCount(0);
  await video.evaluate((v: HTMLVideoElement) => (v.pause(), (v.textTracks[0]!.mode = "hidden")));
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => [...(v.textTracks[0]!.cues ?? [])].map((cue) => (cue as VTTCue).text)[0])).toBe("Hi, I’m Kerim.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda"); // the link kept the view
  await accessible(page);
  await noSideways(page);
});

test("a link can lead straight to the film", async ({ page }) => {
  await open(page, "#film");
  await expect(page.getByRole("region", { name: "Bale in 41 seconds" }).getByRole("button", { name: "Play" })).toBeInViewport({ ratio: 1 });
});

test("has no accessibility faults, also with its menus open", async ({ page }) => {
  await open(page);
  await expect(globe(page)).toBeVisible();
  await accessible(page);
  await page.getByRole("combobox", { name: "Country" }).click();
  await expect(page.getByRole("option", { name: "Kenya" })).toBeVisible();
  await accessible(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Years/ }).click();
  await expect(page.getByRole("dialog", { name: "Years" })).toBeVisible();
  await accessible(page);
});

test("the bale, the table and the sentence agree", async ({ page }) => {
  await open(page, "?place=KEN&years=2023");
  const total = (await page.locator(".bale-head").textContent())!.match(/[\d,]+(?= tonnes)/)![0];
  await expect(page.locator(".lead")).toContainText(`Kenya bought ${total} tonnes`);
  await expect(page.getByRole("row", { name: /^Total/ })).toContainText(`${total} t`);
  const written = await page.getByRole("table").locator("tbody tr td:nth-of-type(1)").allTextContents();
  const tonnes = written.map((t) => (t === "none" ? 0 : Number(t.replace(/[^\d.]/g, "")) / (/kg/.test(t) ? 1000 : 1)));
  // Each row is rounded to a tonne.
  expect(Math.abs(tonnes.reduce((a, b) => a + b, 0) - Number(total.replace(",", "")))).toBeLessThan(tonnes.length / 2);
});

test("a country can be picked by keyboard alone", async ({ page }) => {
  await open(page);
  const picker = page.getByRole("combobox", { name: "Country" });
  await picker.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("searchbox", { name: "Search countries" })).toBeFocused();
  await page.keyboard.type("ken");
  await expect(page.getByRole("option")).toHaveText(["Kenya"]);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
  await expect(page).toHaveURL(/place=KEN/);
  await expect(picker).toBeFocused();
  // Said once by a screen reader, and only after things have settled.
  await expect(page.locator("[aria-live=polite]")).toHaveText(/^Kenya bought/);
});

test("typing on the closed picker searches", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox", { name: "Country" }).focus();
  await page.keyboard.type("congo");
  await expect(page.getByRole("option")).toHaveCount(2);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("atlantis");
  await expect(page.getByText("No country matches that.")).toBeVisible();
});

test("the button that plays the years stays where it is", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone it may move down once, but never up again");
  for (const [place, years] of [["world", ["1996", "1997", "2003", "2020"]], ["RWA", ["2015-2017", "2015-2018", "2015-2021", "2015-2024"]]] as const) {
    const go = (address: string) =>
      page.evaluate((to) => {
        history.pushState(null, "", to);
        dispatchEvent(new PopStateEvent("popstate"));
      }, address);
    await open(page, `?place=${place}&years=${years[0]}`);
    const play = page.getByRole("button", { name: "Play the years" });
    const { y } = (await play.boundingBox())!;
    for (const picked of years.slice(1)) {
      await go(`?place=${place}&years=${picked}`);
      await expect(page.locator(".lead")).toContainText(picked.slice(-4));
      expect((await play.boundingBox())!.y, `${place} in ${picked}`).toBeCloseTo(y, 0);
    }
  }
});

test("years change from the menu and with the arrow keys", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Years/ }).click();
  await page.getByRole("listbox", { name: "Against" }).getByRole("option", { name: "2014" }).click();
  await page.getByRole("listbox", { name: "Year", exact: true }).getByRole("option", { name: "2019" }).click();
  await expect(page).toHaveURL(/years=2014-2019/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".lead")).toContainText("in 2019");

  const later = page.getByRole("slider", { name: /^Later year/ });
  await later.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/years=2014-2020/);
  await expect(page.locator(".lead")).toContainText("in 2020");
  await expect(later).toHaveAttribute("aria-valuetext", /^2020: [\d,]+ tonnes$/);
});

test("a link gives back the same view, and Back goes back", async ({ page, context }) => {
  await open(page);
  await page.getByRole("combobox", { name: "Country" }).click();
  await page.getByRole("searchbox").fill("united states");
  await page.getByRole("option", { name: "United States", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("United States");
  await expect(page.getByRole("button", { name: "Ships" })).toHaveAttribute("aria-pressed", "true"); // its larger side
  await page.getByRole("button", { name: "Buys" }).click();
  await page.getByRole("button", { name: "Dollars" }).click();
  await expect(page.locator(".lead")).toContainText(/bought \$[\d.]+ million/);

  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.locator(".lead")).toHaveText((await page.locator(".lead").textContent())!);
  await expect(other.getByRole("table")).toHaveText((await page.getByRole("table").textContent())!);
  await other.close();

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda");
});

for (const [what, link, says] of [
  ["the world", "?place=world&years=2023", /million tonnes of used clothing crossed a border in 2023/],
  ["a shipper", "?place=USA&years=2023", /^The United States shipped/],
  ["a small island", "?place=NRU&years=2023", /^Nauru bought/],
  ["a place without records", "?place=PCN&years=2023", /^There is no record of /],
  ["a long name", "?place=VCT&years=2015-2023", /^Saint Vincent and the Grenadines bought/],
  ["a year with nothing to compare", "?place=SSD&years=2005", /Until 2011 it was counted in Sudan\.$/],
] as const) {
  test(`shows ${what}`, async ({ page }) => {
    await open(page, link);
    await expect(page.locator(".lead")).toHaveText(says);
    await noSideways(page);
    await accessible(page);
  });
}

test("the globe turns by dragging, and rests when nobody touches it", async ({ page, isMobile }) => {
  await open(page);
  await expect(globe(page)).toBeVisible();
  await globe(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  const names = () => page.locator(".globe-name").evaluateAll((all) => all.map((n) => n.getAttribute("style")).join());
  const before = await names();
  const box = (await globe(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (!isMobile) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 10, { steps: 6 });
    await page.mouse.up();
    await expect.poll(names).not.toBe(before);
  } else expect(await globe(page).evaluate((g) => getComputedStyle(g).touchAction)).toBe("pan-y"); // the page still scrolls
  await page.waitForTimeout(1000);
  const frames = await page.evaluate(async () => {
    let asked = 0;
    const real = window.requestAnimationFrame;
    window.requestAnimationFrame = (f) => (asked++, real(f));
    await new Promise((done) => setTimeout(done, 1000));
    window.requestAnimationFrame = real;
    return asked;
  });
  expect(frames).toBe(0);
});

test("every supplier can be listed and downloaded", async ({ page }) => {
  await open(page);
  const button = page.getByRole("button", { name: /^Show all \d+ suppliers$/ });
  const count = Number((await button.textContent())!.match(/\d+/));
  await button.click();
  await expect(page.locator("table").last().locator("tbody tr")).toHaveCount(count);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
  const lines = (await readFile(await file.path(), "utf8")).trim().split("\n");
  expect(lines[0]).toMatch(/shipped from,bought by,region of the shipper,tonnes in 2015,tonnes in 2017$/);
  expect(lines).toHaveLength(count + 1);
});

test("pointing at a fold names it", async ({ page, isMobile }) => {
  await open(page, "?place=KEN&years=2023");
  const bale = page.locator(".bale svg");
  const { width, height } = (await bale.boundingBox())!;
  const middle = { x: width / 2, y: height / 2 };
  if (isMobile) await bale.tap({ position: middle });
  else await bale.hover({ position: middle });
  await expect(page.locator(".bale .tip")).toHaveText(/^China[\d,]+ tonnes, \d+%$/);
});

test("a tap on the globe opens a sheet, a click opens the country", async ({ page, isMobile }) => {
  await open(page, "?place=world&years=2023");
  await expect(globe(page)).toBeVisible();
  await globe(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  const name = page.locator(".globe-name", { hasText: "China" });
  const at = (await name.boundingBox())!;
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  if (isMobile) {
    await page.touchscreen.tap(x, y);
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText("China");
    await accessible(page);
    await sheet.getByRole("button", { name: "Open China" }).click();
  } else await page.mouse.click(x, y);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("China");
});
