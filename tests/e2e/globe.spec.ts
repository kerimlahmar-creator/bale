// The globe page, the way people use it.
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { accessible, expect, globe, noSideways, open, scrolled, test } from "./test.ts";

/** A finger that goes from one point to another, sent the way Chrome gets it from a screen. */
async function swipe(page: Page, from: [number, number], to: [number, number]) {
  const finger = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", part?: number) =>
    finger.send("Input.dispatchTouchEvent", { type, touchPoints: part === undefined ? [] : [{ x: from[0] + (to[0] - from[0]) * part, y: from[1] + (to[1] - from[1]) * part }] });
  await send("touchStart", 0);
  for (let n = 1; n <= 12; n++) await send("touchMove", n / 12);
  await send("touchEnd");
  await finger.detach();
}

test("opens on Rwanda, 2017 against 2015", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle(/Bale/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda");
  await expect(page.locator(".lead")).toHaveText(/^Rwanda bought [\d,]+ tonnes of used clothing in 2017, about half what it bought at its 2015 peak\. By 2022 it was back to [\d,]+ tonnes\. By Rwanda’s own records, most of it has gone on to DR Congo since 2017\.$/);
  await expect(page.locator(".bale-head")).toHaveText([/^2015 [\d,]+ tonnes$/, /^2017 [\d,]+ tonnes$/]);
  await expect(page.getByText("World trade records for 2023 and 2024 leave out most of what Rwanda bought. Rwanda’s own reports have what is missing here, and the Rwanda page uses them.")).toBeVisible();
  await expect(globe(page)).toBeVisible();
  await noSideways(page);
});

test("says on its first screen what Bale is and why it starts with Rwanda, and shows the globe", async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  const { height } = page.viewportSize()!;
  await expect(page.getByText("Many of the clothes people give away are sold abroad in bales.")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("link", { name: "Watch Bale in 41 seconds" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("link", { name: "Did that keep them out?" })).toHaveAttribute("href", "./rwanda/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", isMobile ? "68px" : "104px");
  const at = (await page.locator(".globe").boundingBox())!;
  expect(at.y + at.height - 28).toBeLessThan(height); // under the globe there is room for names
  await expect(page.locator(".globe-name[data-inked]")).toHaveText("Rwanda");
  const years = (await page.locator(".strip-years").first().boundingBox())!;
  if (isMobile) {
    // The answer comes right after the globe, and the years so soon that both fit on a screen, to watch it while they play.
    const lead = (await page.locator(".lead").boundingBox())!;
    expect(lead.y).toBeGreaterThan(at.y + at.height);
    expect(years.y).toBeGreaterThan(lead.y);
    expect(years.y + years.height - at.y).toBeLessThan(height);
  } else expect(years.y + years.height).toBeLessThanOrEqual(height);
  await expect(page.getByRole("button", { name: "Years: 2015 and 2017" })).toBeVisible();
  await open(page, "?place=KEN");
  await expect(page.getByRole("link", { name: "Did that keep them out?" })).toHaveCount(0);
});

test("has a film with sound and captions, and fetches none of it before it is played", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await open(page);
  await expect(globe(page)).toBeVisible();
  expect(asked.filter((file) => /\.(mp4|vtt)$/.test(file))).toEqual([]);

  // The link at the top goes there and plays it, in one click.
  await page.getByRole("link", { name: "Watch Bale in 41 seconds" }).click();
  const film = page.getByRole("region", { name: "Bale in 41 seconds" });
  const video = film.locator("video");
  await expect(video).toBeInViewport({ ratio: 1 });
  await expect(video).toBeFocused();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);
  expect(await video.evaluate((v: HTMLVideoElement) => [Math.round(v.duration), v.videoWidth, v.controls, v.muted])).toEqual([41, 1920, true, false]);
  await expect(film.getByRole("button", { name: "Play" })).toHaveCount(0);

  // Captions are off until someone asks, here or in the player's own menu.
  const mode = () => video.evaluate((v: HTMLVideoElement) => v.textTracks[0]!.mode);
  expect(await mode()).not.toBe("showing");
  await film.getByRole("button", { name: "Show captions" }).click();
  expect(await mode()).toBe("showing");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => [...(v.textTracks[0]!.cues ?? [])].map((cue) => (cue as VTTCue).text)[0])).toBe("Hi, I’m Kerim.");
  await video.evaluate((v: HTMLVideoElement) => (v.pause(), (v.textTracks[0]!.mode = "disabled")));
  await expect(film.getByRole("button", { name: "Show captions" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda"); // the link kept the view
  await accessible(page);
  await noSideways(page);
});

test("captions can be asked for before the film plays", async ({ page }) => {
  await open(page, "#film");
  const film = page.getByRole("region", { name: "Bale in 41 seconds" });
  await film.getByRole("button", { name: "Show captions" }).click();
  await film.getByRole("button", { name: "Play" }).click();
  await expect.poll(() => film.locator("video").evaluate((v: HTMLVideoElement) => v.textTracks[0]!.activeCues?.length)).toBe(1);
  await film.getByRole("button", { name: "Hide captions" }).click();
  await expect(film.getByRole("button", { name: "Show captions" })).toBeVisible();
});

test("a link can lead straight to the film, which waits there", async ({ page }) => {
  await open(page, "#film");
  const film = page.getByRole("region", { name: "Bale in 41 seconds" });
  await expect(film.getByRole("button", { name: "Play" })).toBeInViewport({ ratio: 1 });
  // What the film leaves out stands beside it, each with a way to more.
  const links = film.getByRole("listitem").getByRole("link");
  await expect(links).toHaveText(["See every year", "What the records can’t say", "Try it yourself", "What can be wrong with a weight", "See the tests"]);
  for (const to of await links.evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) {
    await page.goto(to);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const part = to.split("#")[1];
    if (part) await expect(page.locator(`#${part}`)).toBeInViewport();
  }
});

test("Back from the film leaves no voice behind", async ({ page }) => {
  await open(page);
  const film = page.locator("video");
  const stopped = () => film.evaluate((v: HTMLVideoElement) => v.paused);
  await page.getByRole("link", { name: /^Watch Bale/ }).click();
  await expect(page).toHaveURL(/#film$/);
  await expect.poll(stopped).toBe(false);
  await expect(film).toBeInViewport({ ratio: 0.9 });
  await page.goBack();
  await expect(film).not.toBeInViewport();
  await expect.poll(stopped).toBe(true);
});

test("a bale never turns black with wires on its way to another unit", async ({ page }) => {
  await open(page, "?place=ARE&unit=dollars");
  const wires = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let most = 0;
          const began = performance.now();
          const look = () => {
            for (const bale of document.querySelectorAll(".bale svg")) most = Math.max(most, bale.querySelectorAll(`path[stroke-width="2.5"]`).length);
            if (performance.now() - began < 900) requestAnimationFrame(look);
            else resolve(most);
          };
          look();
        }),
    );
  for (const [name, place] of [["Tonnes", "ARE"], ["Dollars", "ARE"]]) {
    const seen = wires();
    await page.getByText(name!, { exact: true }).first().click();
    expect(await seen, `${name} for ${place}`).toBeLessThan(20);
  }
});

test("Back to another country in another unit draws its bale at the right length", async ({ page }) => {
  await open(page, "?place=KEN");
  /** How far the outline of the cloth goes, in percent of the width that is there. */
  const long = () =>
    page.locator(".bales-drawn").first().evaluate((box) => {
      const outline = box.querySelector(".bale svg path")!.getAttribute("d")!;
      return Math.round((100 * Math.max(...[...outline.matchAll(/([\d.]+),/g)].map(([, x]) => Number(x)))) / box.clientWidth);
    });
  await expect.poll(long).toBe(100);
  await page.getByRole("table").getByRole("link", { name: "China", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("China");
  await page.getByText("Dollars", { exact: true }).first().click();
  await expect(page).toHaveURL(/unit=dollars/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
  await expect.poll(long).toBe(100);
});

test("a page that is loaded again, or gone back to, stands where it stood", async ({ page }) => {
  await open(page, "?place=KEN");
  await page.evaluate(() => scrollTo(0, 700));
  await page.reload();
  await expect(page.locator(".lead")).toBeVisible();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(700);
  // A reader's own wheel ends the search for the old place.
  await page.evaluate(() => (dispatchEvent(new Event("wheel")), scrollTo(0, 500)));
  await page.goto("./method/");
  await page.goBack();
  await expect(page.locator(".lead")).toBeVisible();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(500);
});

test("the menu leads back to the country that was on the globe", async ({ page }) => {
  await open(page, "?place=KEN&years=2019");
  const menu = page.getByRole("navigation").first();
  await menu.getByRole("link", { name: /lab$/i }).click(); // on a phone it is only "Lab"
  await expect(page).toHaveURL(/\/lab\//);
  await menu.getByRole("link").first().click();
  await expect(page).toHaveURL(/\?place=KEN&years=2019$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
});

test("a name in the table opens that country", async ({ page }) => {
  await open(page);
  const china = page.getByRole("table").getByRole("link", { name: "China", exact: true });
  await expect(china).toHaveAttribute("href", "?place=CHN");
  await china.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("China");
  await expect(page).toHaveURL(/\?place=CHN$/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda");
});

test("on a phone, Back closes what lies over the page and keeps what was picked", async ({ page, isMobile }) => {
  test.skip(!isMobile, "A desktop shows the page beside its lists");
  await page.goto("./method/");
  await open(page);
  const address = page.url();
  const countries = page.getByRole("searchbox", { name: "Search countries" });
  const years = page.getByRole("dialog", { name: "Years" });

  await page.getByRole("combobox", { name: "Country" }).click();
  await expect(countries).toBeVisible();
  await page.goBack();
  await expect(countries).toHaveCount(0);
  expect(page.url()).toBe(address);

  await page.getByRole("button", { name: /^Years/ }).click();
  await years.getByRole("listbox", { name: "Compare with" }).getByRole("option", { name: "2014" }).click();
  await years.getByRole("listbox", { name: "Year", exact: true }).getByRole("option", { name: "2019" }).click();
  await expect(page).toHaveURL(/years=2014-2019/);
  await page.goBack();
  await expect(years).toHaveCount(0);
  await expect(page).toHaveURL(/years=2014-2019/);
  await expect(page.locator(".lead")).toContainText("in 2019");

  // Closed in any other way, a list leaves nothing behind for Back to undo.
  await page.getByRole("button", { name: /^Years/ }).click();
  await years.getByRole("button", { name: "Close" }).click();
  await expect(years).toHaveCount(0);
  await page.getByRole("combobox", { name: "Country" }).click();
  await expect(countries).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(countries).toHaveCount(0);
  await page.getByRole("combobox", { name: "Country" }).click();
  await countries.fill("kenya");
  await page.getByRole("option", { name: "Kenya", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kenya");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rwanda");
  await expect(page).toHaveURL(/years=2014-2019/);
  await page.goBack();
  await expect(page).toHaveURL(/method/);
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

test("the button that plays the years stays where it is", async ({ page }) => {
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

test("the years play from the first to the last complete one, and stop there", async ({ page, isMobile }) => {
  test.skip(isMobile, "The same on a phone");
  test.slow(); // it loads every year there is
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: 0 });
  await open(page);
  await page.clock.pauseAt(600_000); // from here on a year only passes when the test says so
  await page.getByRole("button", { name: "Play the years" }).click();
  const stop = page.getByRole("button", { name: "Stop" });
  const seen: number[] = [];
  while (await stop.isVisible()) {
    await expect(page.locator(".numbers")).not.toHaveAttribute("data-waiting");
    seen.push(Number(new URL(page.url()).searchParams.get("years")));
    await page.clock.runFor(900);
  }
  expect(seen).toEqual(Array.from({ length: 2022 - 1995 + 1 }, (_, n) => 1995 + n)); // the records for 2023 and 2024 leave out most of it
});

test("Back while the years play returns to the view before, and it stands still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: 0 });
  await page.goto("./method/");
  await open(page);
  await page.clock.pauseAt(600_000);
  const play = page.getByRole("button", { name: "Play the years" });
  const said = () => page.locator(".lead").innerText();
  const loaded = () => expect(page.locator(".numbers")).not.toHaveAttribute("data-waiting");
  const opening = await said();
  // Playing one year after another is a step after two years to compare. After one, it goes on from there.
  for (const place of ["", "China"]) {
    if (place) {
      await page.getByRole("table").getByRole("link", { name: place, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(place);
      await loaded();
    }
    await play.click();
    for (const year of [1995, 1996, 1997]) {
      await expect(page).toHaveURL(new RegExp(`years=${year}$`));
      await loaded();
      await page.clock.runFor(900);
    }
    await page.goBack();
    await expect(play).toBeVisible();
    await loaded();
    await page.clock.runFor(3000);
    expect(new URL(page.url()).search).toBe("");
    expect(await said()).toBe(opening);
  }
  await page.goBack();
  await expect(page).toHaveURL(/method/);
});

test("a finger that scrolls the page over the years changes nothing, but a tap and a slide do", async ({ page, isMobile }) => {
  test.skip(!isMobile, "There is no finger on a desktop");
  await open(page);
  const columns = page.locator(".strip-control");
  /** The columns in the middle of the screen, once the page no longer coasts. */
  const middleOfScreen = async () => {
    await scrolled(page);
    await columns.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await scrolled(page);
    return (await columns.boundingBox())!;
  };
  for (const part of [0.2, 0.5, 0.9]) {
    const at = await middleOfScreen();
    const [x, y] = [at.x + at.width * part, at.y + at.height / 2];
    const top = await page.evaluate(() => scrollY);
    await swipe(page, [x, y], [x + 4, y - 160]);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top + 50);
    await page.waitForTimeout(300); // a year is asked for a moment after the finger rests
    expect(new URL(page.url()).search).toBe("");
  }
  const at = await middleOfScreen();
  const middle = (year: number) => at.x + (at.width * (year - 1995 + 0.5)) / 30;
  await page.touchscreen.tap(middle(2005), at.y + 30);
  await expect(page).toHaveURL(/years=2005-2017/); // the nearer of the two moved
  await swipe(page, [middle(2005), at.y + 30], [middle(2010), at.y + 34]);
  await expect(page).toHaveURL(/years=2010-2017/);
});

test("a link to a place that is not in the records says so, and opens on Rwanda as usual", async ({ page }) => {
  const wrong = (code: string) => page.getByText(`There is no place with the code “${code}” in the records, so this link opened on Rwanda.`);
  for (const [address, code] of [["?place=XXX&years=2023", "XXX"], ["?place=Narnia", "NARNIA"]] as const) {
    await open(page, address);
    await expect(wrong(code)).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".lead")).toHaveText(/^Rwanda bought .* in 2017/);
    expect(new URL(page.url()).search).toBe("");
  }
  await accessible(page);
  await noSideways(page);
  await open(page, "?place=ken");
  await expect(page.locator(".lead")).toContainText("Kenya bought");
  await expect(page.getByText("There is no place")).toHaveCount(0);
});

test("another country opens on its own newest year, unless someone has picked years", async ({ page }) => {
  const pick = async (name: string) => {
    await page.getByRole("combobox", { name: "Country" }).click();
    await page.getByRole("searchbox").fill(name);
    await page.getByRole("option", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  };
  await open(page);
  await pick("Kenya");
  expect(new URL(page.url()).search).toBe("?place=KEN");
  await expect(page.locator(".lead")).toContainText("in 2023");
  await pick("Rwanda");
  await expect(page.getByRole("button", { name: "Years: 2015 and 2017" })).toBeVisible();
  await open(page, "?years=2010");
  await pick("Kenya");
  await expect(page.locator(".lead")).toContainText("in 2010");
});

test("years change from the menu and with the arrow keys", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Years/ }).click();
  await page.getByRole("listbox", { name: "Compare with" }).getByRole("option", { name: "2014" }).click();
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
    await expect(page.locator(".globe-name[data-inked]")).toHaveCount(what === "the world" ? 0 : 1); // even in a crowd of islands
    await noSideways(page);
    await accessible(page);
  });
}

test("a year to doubt is marked wherever it is named", async ({ page }) => {
  await open(page, "?place=AGO&years=2014");
  await expect(page.locator(".lead")).toHaveText(/^Angola bought 481,044 tonnes .+ The total is 3\.6 times the year before’s and 3\.9 times the year after’s, so it may be a mistake in the records\.$/);
  await expect(page.locator(".bale-head")).toHaveText(/^2014, possibly a mistake 481,044 tonnes$/);
  await open(page, "?place=AGO&years=2022");
  await expect(page.locator(".lead")).toHaveText(/ Angola’s own customs counted 93,139 tonnes, less than half of that\.$/);
  await expect(page.locator(".bale-head")).toHaveText(/^2022, weight disputed 196,047 tonnes$/);
  await open(page, "?place=PAK&years=2021");
  await expect(page.locator(".lead")).toHaveText(/, 48% of it shipped from the United States\. The weight of that part is an estimate from the price\.$/);
  await expect(page.locator(".bale-head")).toHaveText(/^2021, partly estimated [\d,]+ tonnes$/);
  await accessible(page);
  await noSideways(page);
});

test("two late years keep their labels apart, and a country that sent no report has a note", async ({ page }) => {
  await page.goto("?place=RUS&years=2022-2024");
  const labels = page.locator(".strip-years b");
  await expect(labels).toHaveText(["2022", "2024"]);
  const [early, late] = await labels.evaluateAll((all) => all.map((label) => label.getBoundingClientRect()));
  expect(late!.left).toBeGreaterThanOrEqual(early!.right);
  await expect(page.getByText("World trade records have no report from Russia itself for 2022 to 2024")).toBeVisible();
  // Rwanda sent none for 2023 either, but there the page says what is missing.
  await page.goto("?place=RWA&years=2023");
  await expect(page.getByText("Rwanda’s own reports have what is missing here, and the Rwanda page uses them.")).toBeVisible();
  await expect(page.getByText("have no report from")).toHaveCount(0);
});

test("a report that came too late for the records is compared with them, and the year is marked", async ({ page }) => {
  await page.goto("?place=IRQ&years=2022");
  await expect(page.locator(".lead")).toHaveText(/ Iraq’s own customs counted 711 tonnes, almost none of that\. The rest is only what the sellers wrote down\.$/);
  await expect(page.locator(".bale-head")).toHaveText(/^2022, disputed 62,108 tonnes$/);
  await expect(page.getByText("The report that Iraq sent for 2022 came too late for these records, so they have only what its partners wrote down.")).toBeVisible();
  await accessible(page);
  await noSideways(page);
});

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
  } else expect(await globe(page).evaluate((g) => getComputedStyle(g).touchAction)).toBe("pan-y pinch-zoom"); // the page still scrolls, and two fingers still enlarge it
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
  await expect(page.locator("table tbody tr")).toHaveCount(count);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download CSV" }).click()]);
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
  const lines = (await readFile(await file.path(), "utf8")).trim().split("\n");
  expect(lines[0]).toMatch(/shipped from,bought by,region of the shipper,tonnes in 2015,tonnes in 2017,years in which the list of the seller has less than half of it,years in which the list of the buyer has less than half of it,years in which the weight is an estimate from the price$/);
  expect(lines.find((line) => line.startsWith("China,Rwanda,"))).toMatch(/,2015 and 2017,,$/);
  expect(lines).toHaveLength(count + 1);
  await page.getByRole("button", { name: "Show the 8 largest suppliers" }).click();
  await expect(button).toBeVisible();
});

test("nothing is wider than the narrowest phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Only for phones");
  await page.setViewportSize({ width: 320, height: 640 });
  for (const link of ["", "?place=world", "?place=VCT&years=2015-2023", "?place=RWA&side=ships&unit=dollars", "?place=ARM&years=2008"]) {
    await open(page, link);
    await noSideways(page);
  }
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
    // Closing it leaves the page where it was.
    const top = await page.evaluate(() => scrollY);
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toHaveCount(0);
    expect(await page.evaluate(() => [scrollY, document.activeElement?.tagName])).toEqual([top, "BODY"]);
    await page.touchscreen.tap(x, y);
    await expect(sheet).toBeVisible();
    await page.goBack(); // as in an app
    await expect(sheet).toHaveCount(0);
    await expect(page.locator(".lead")).toContainText("crossed a border in 2023");
    expect(await page.evaluate(() => scrollY)).toBe(top);
    await page.touchscreen.tap(x, y);
    await sheet.getByRole("button", { name: "Open China" }).click();
  } else await page.mouse.click(x, y);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("China");
});
