// Films the built site for docs/video/bale.mp4, and cuts the moving picture in the README from it.
//
//   npm run build && node scripts/video.ts     all of it, which needs ffmpeg
//   node scripts/video.ts --draft lab          one scene, with a tenth of the pictures
//
// Under the words is the real site in a frame, so the film can't show anything the site doesn't. The site's clock is
// moved by hand, a sixtieth of a second for every picture, so the film is smooth however slow the machine is. The years
// run four times as fast as on the site, the globe turns half as fast, and waiting for files and the model is cut.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { chromium, type Browser, type Frame } from "@playwright/test";

declare global {
  interface Window {
    film: { hold(): void; tick(ms: number): Promise<void> };
  }
}

const PORT = 5196;
const SITE = `http://127.0.0.1:${PORT}/bale/`;
const WORK = "node_modules/.cache/video";
const OUT = "docs/video/bale.mp4";
/** GitHub shows no film inside a README, so that has a GIF of these parts: the scene, and from which second to which. */
const LOOP = "docs/pictures/bale.gif";
const PARTS = [["world", 1, 9.4], ["rwanda", 0.6, 3.6], ["lab", 1.6, 7]] as const;
const FPS = 60;
const [WIDTH, HEIGHT] = [1920, 1080];
/** The words have the top of the picture, down to here. */
const BAND = 196;
/** How many scenes are filmed at once. Each has its own Chrome. */
const AT_ONCE = 3;

/** Something moves to these numbers. A function finds them when its turn comes. */
type Step = { at: number; takes?: number; to: number[] | ((site: Frame) => Promise<number[]>) };
type Scene = {
  name: string;
  address: string;
  /** The size of the window that the site thinks it is in. */
  window: [width: number, height: number];
  seconds: number;
  words: [at: number, text: string][];
  /** Which part of that window fills the picture: left edge, top edge and width. The last number hides all to the left of it. */
  view: Step[];
  scroll?: Step[];
  /** Where the pointer is in the window, and when its button is down. */
  pointer?: Step[];
  press?: [from: number, to: number][];
  does?: [at: number, act: (site: Frame) => Promise<unknown>][];
  /** How many times faster than life the site runs. */
  speed?: (at: number) => number;
  /** The last scene has no words above it, but these beside the globe. */
  card?: string;
};

const go = (address: string) => (site: Frame) =>
  site.evaluate((to) => {
    history.pushState(null, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, address);
/** Scrolls until the words are this far from the top of the window. */
const words = (text: string, above: number) => async (site: Frame) => [
  await site
    .getByText(text)
    .first()
    .evaluate((e, a) => e.getBoundingClientRect().top + scrollY - a, above),
];
const middle = (selector: string) => async (site: Frame) =>
  site
    .locator(selector)
    .first()
    .evaluate((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    });

const SCENES: Scene[] = [
  {
    name: "world",
    address: "?place=world&years=1995",
    window: [1440, 660],
    seconds: 11.8,
    words: [
      [0, "Where do the world’s used clothes go?"],
      [3.4, "Bale maps 30 years of the trade, country by country."],
      [7.3, "In 2016 Rwanda raised its tariff on them to $2.50 a kilo."],
    ],
    view: [
      { at: 0, to: [0, 0, 1440, 0] },
      { at: 7.3, takes: 1.6, to: [577, 143, 890, 700] },
    ],
    pointer: [
      { at: 0, to: [560, 470] },
      { at: 0.3, takes: 0.8, to: middle(".strip-play") },
      { at: 7.3, takes: 0.01, to: [-99, -99] },
    ],
    press: [
      [1.2, 1.3],
      [6.42, 6.52],
    ],
    does: [[7.3, go("?place=RWA&years=2015")]],
    speed: (t) => (t > 1.3 && t < 6.4 ? 4 : t > 7.3 && t < 8.9 ? 0.5 : 1),
  },
  {
    name: "rwanda",
    address: "rwanda/",
    window: [1280, 587],
    seconds: 8.6,
    words: [
      [0, "Imports fell the month it began, by more than half."],
      [4.4, "And most of what still came in went on to DR Congo."],
    ],
    view: [{ at: 0, to: [458, 16, 1010, 480] }],
    scroll: [
      { at: 0, to: words("Imports fell that very month", 150) },
      { at: 4.4, to: words("But 17,400 tonnes", 150) },
    ],
  },
  {
    name: "lab",
    address: "lab/?v=1&do=KEN.duty.0p-0.35kg.sum.general",
    window: [1440, 660],
    seconds: 13,
    words: [
      [0, "What if Kenya did the same?"],
      [4.6, "The model says it would buy 61% less."],
      [8.8, "And it shows which countries would buy more."],
    ],
    view: [
      { at: 0, to: [40, 0, 1360, 0] },
      { at: 4.6, takes: 1.4, to: [488, 70, 864, 0] },
      { at: 8.8, takes: 1.2, to: [480, 4, 950, 0] },
    ],
    scroll: [
      { at: 0, to: [64] },
      { at: 8.8, takes: 1.2, to: words("Where it would go instead", 16) },
    ],
    pointer: [
      { at: 0, to: [620, 560] },
      { at: 0.8, takes: 0.9, to: middle(".slide-thumb") },
      {
        at: 2.1,
        takes: 2,
        to: async (site) =>
          site.locator(".slide-control").first().evaluate((e) => {
            const { x, y, width, height } = e.getBoundingClientRect();
            return [x + 12 + (width - 24) / 2, y + height / 2];
          }),
      },
      { at: 8.8, takes: 0.01, to: [-99, -99] },
    ],
    press: [[1.9, 4.3]],
  },
  {
    name: "scorecard",
    address: "scorecard/",
    window: [1280, 587],
    seconds: 7,
    words: [[0, "Is the model right? Every test is shown, even the misses."]],
    view: [{ at: 0, to: [0, 0, 1280, 0] }],
    scroll: [
      { at: 0, to: [62] },
      { at: 2, takes: 2.4, to: words("Big tariff changes on record", 20) },
    ],
  },
  {
    name: "end",
    address: "?place=world&years=2023",
    window: [1440, 660],
    seconds: 3.5,
    words: [],
    view: [
      { at: 0, to: [470, 119, 786, 700] },
      { at: 0, takes: 3.5, to: [478, 127, 764, 700] },
    ],
    card: "<h1>Bale</h1><p>The world’s used-clothing trade, 1995 to 2024</p><p>Free and open source</p><small>Trade data: CEPII BACI and Rwanda’s own reports.<br>Map: Natural Earth.</small>",
  },
];

/** Runs in the site before its own scripts. The clock is the real one until `hold`, and after that only `tick` moves it. */
function clock() {
  if (top === window) return;
  const wait = setTimeout.bind(window);
  const frame = requestAnimationFrame.bind(window);
  const real = performance.now.bind(performance);
  let now = real();
  let held = false;
  let id = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const waits = new Map<number, { at: number; run: () => void }>();
  const move = (to: number) => {
    now = to;
    for (const [key, { at, run }] of [...waits].sort((a, b) => a[1].at - b[1].at)) {
      if (at > now || !waits.delete(key)) continue;
      run();
    }
    const due = [...frames.values()];
    frames.clear();
    for (const draw of due) draw(now);
  };
  const live = () => {
    if (held) return;
    move(real());
    frame(live);
  };
  frame(live);
  performance.now = () => (held ? now : real());
  window.requestAnimationFrame = (draw) => (frames.set(++id, draw), id);
  window.cancelAnimationFrame = (key) => void frames.delete(key);
  window.setTimeout = ((run: (...a: unknown[]) => void, ms = 0, ...a: unknown[]) => (waits.set(++id, { at: performance.now() + ms, run: () => run(...a) }), id)) as typeof setTimeout;
  window.clearTimeout = (key) => void waits.delete(Number(key));
  // Sharp enough for the closest view.
  Object.defineProperty(window, "devicePixelRatio", { get: () => 2 });
  // What the film leaves out of the picture is still in the site's window, so the story goes on.
  window.IntersectionObserver = class extends IntersectionObserver {
    constructor(tell: IntersectionObserverCallback, how?: IntersectionObserverInit) {
      super(tell, { ...how, root: document });
    }
  };

  // What the site is waiting for: files, and the model's last answer.
  let files = 0;
  const load = fetch.bind(window);
  window.fetch = async (...ask) => {
    files++;
    try {
      return await load(...ask);
    } finally {
      files--;
    }
  };
  let asked = 0;
  let answered = 0;
  window.Worker = class extends Worker {
    constructor(...made: ConstructorParameters<typeof Worker>) {
      super(...made);
      this.addEventListener("message", ({ data }) => {
        if (data?.id && (data.kind === "ranges" || data.kind === "error")) answered = Math.max(answered, data.id);
      });
    }
    override postMessage(message: { id?: number }, ...rest: never[]) {
      if (message?.id) asked = message.id;
      super.postMessage(message, ...rest);
    }
  };

  const ages = new WeakMap<Animation, number>();
  const turn = () => new Promise((done) => wait(done, 0));
  window.film = {
    hold() {
      now = real();
      held = true;
    },
    async tick(ms) {
      move(now + ms);
      do await turn();
      while (files > 0 || answered < asked);
      await turn();
      for (const a of document.getAnimations()) {
        const age = ages.has(a) ? ages.get(a)! + ms : 0;
        ages.set(a, age);
        if (age >= Number(a.effect?.getComputedTiming().endTime)) a.finish();
        else {
          a.pause();
          a.currentTime = age;
        }
      }
    },
  };
}

function stage({ address, window: [width, height], card }: Scene): string {
  const font = readdirSync("dist/assets").find((name) => /^archivo-latin-wdth.*woff2$/.test(name));
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Archivo; src: url(../assets/${font}) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }
* { margin: 0; box-sizing: border-box; }
body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: #fff; color: #16191a; font: 750 62px/1.1 Archivo; }
#words { height: ${BAND}px; padding: 0 72px; display: flex; align-items: center; border-bottom: 4px solid; }
#view { position: absolute; inset: ${card ? 0 : BAND}px 0 0; overflow: hidden; }
iframe { width: ${width}px; height: ${height}px; border: 0; transform-origin: 0 0; }
svg { position: absolute; left: 0; top: 0; width: 34px; transform-origin: 0 0; pointer-events: none; }
#card { position: absolute; left: 72px; top: 50%; width: 640px; translate: 0 -50%; }
#card h1 { font-size: 190px; font-weight: 800; line-height: 1; margin-left: -8px; }
#card p { font-size: 44px; font-weight: 600; line-height: 1.2; margin-top: 28px; }
#card small { display: block; font-size: 25px; font-weight: 450; line-height: 1.4; margin-top: 56px; color: #4c544f; }
</style>
${card ? "" : '<div id="words"></div>'}
<div id="view"><iframe name="site" src="../${address}"></iframe>
<svg viewBox="-1 -1 15 23"><path d="M0 0V17l4.1-3.6 2.6 6.1 2.9-1.2L7 12.300h5.600z" fill="#16191a" stroke="#fff" stroke-width="1.300" stroke-linejoin="round"/></svg></div>
${card ? `<div id="card">${card}</div>` : ""}`;
}

/** Slow at both ends. */
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** Where something is at a moment, after all the steps that have begun. */
async function along(steps: Step[], t: number, site: Frame): Promise<number[]> {
  let now: number[] = [];
  for (const step of steps) {
    if (step.at > t) break;
    if (typeof step.to === "function") step.to = await step.to(site);
    const k = step.takes ? ease(Math.min(1, (t - step.at) / step.takes)) : 1;
    now = step.to.map((x, n) => (now[n] ?? x) + (x - (now[n] ?? x)) * k);
  }
  return now;
}

/** `every`: how many sixtieths of a second there are between two pictures. */
async function film(browser: Browser, scene: Scene, every: number): Promise<string> {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
  await context.addInitScript(clock);
  const page = await context.newPage();
  await page.route("**/film/", (route) => route.fulfill({ contentType: "text/html", body: stage(scene) }));
  await page.goto(`${SITE}film/`, { waitUntil: "networkidle" });
  const site = page.frame("site")!;
  await site.locator("h1").first().waitFor();
  await site.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2000); // the globe's first turn, and the model's first range
  await site.evaluate(() => window.film.hold());

  const file = `${WORK}/${scene.name}.mp4`;
  const color = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
  const tape = spawn(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "image2pipe", "-framerate", `${FPS / every}`, "-c:v", "png", "-i", "-"]
      .concat(["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", ...color])
      .concat(["-c:v", "libx264", "-preset", "slow", "-crf", "21", "-tune", "animation", file]),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const camera = await context.newCDPSession(page);
  const acts = [...(scene.does ?? [])];
  let down = false;
  let hand: number[] = [];
  for (let n = 0; n < scene.seconds * FPS; n++) {
    const t = n / FPS;
    while (acts[0] && acts[0][0] <= t) await acts.shift()![1](site);
    if (scene.scroll) await site.evaluate((y) => scrollTo(0, y!), (await along(scene.scroll, t, site))[0]);
    const [x, y, w, from] = (await along(scene.view, t, site)) as [number, number, number, number];
    const scale = WIDTH / w;
    if (scene.pointer) {
      const [px, py] = (await along(scene.pointer, t, site)) as [number, number];
      const next = [(px - x) * scale, (py - y) * scale];
      if (next.join() !== hand.join()) await page.mouse.move(next[0]!, BAND + next[1]!);
      hand = next;
      const press = scene.press?.some(([a, b]) => a <= t && t < b) ?? false;
      if (press !== down) await (press ? page.mouse.down() : page.mouse.up());
      down = press;
    }
    const speed = scene.speed?.(t) ?? 1;
    const ticks = Math.max(1, Math.round(speed));
    for (let k = 0; k < ticks; k++) await site.evaluate((ms) => window.film.tick(ms), (1000 / FPS / ticks) * speed);
    if (n % every) continue;
    await page.evaluate(
      ({ text, frame, clip, hand: [hx, hy], small }) => {
        const says = document.querySelector("#words");
        if (says && says.textContent !== text) says.textContent = text;
        const { style } = document.querySelector("iframe")!;
        style.transform = frame;
        style.clipPath = clip;
        const arrow = document.querySelector("svg")!;
        arrow.style.display = hx === undefined ? "none" : "";
        arrow.style.transform = `translate(${hx}px, ${hy}px) scale(${small ? 0.88 : 1})`;
      },
      { text: scene.words.findLast(([at]) => at <= t)?.[1] ?? "", frame: `scale(${scale}) translate(${-x}px, ${-y}px)`, clip: `inset(0 0 0 ${from}px)`, hand, small: down },
    );
    const { data } = await camera.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    if (!tape.stdin.write(Buffer.from(data, "base64"))) await once(tape.stdin, "drain");
  }
  tape.stdin.end();
  await once(tape, "close");
  await context.close();
  return file;
}

const asked = process.argv.slice(2).filter((word) => !word.startsWith("--"));
const every = process.argv.includes("--draft") ? 10 : 1;
const scenes = SCENES.filter(({ name }) => !asked.length || asked.includes(name));
mkdirSync(WORK, { recursive: true });
mkdirSync("docs/video", { recursive: true });
const server = spawn(process.execPath, ["tests/e2e/serve.ts", String(PORT)], { stdio: "inherit" });
try {
  for (let k = 0; !(await fetch(SITE).catch(() => undefined))?.ok; k++) {
    if (k > 50) throw new Error("The site did not start. Run `npm run build` first.");
    await new Promise((done) => setTimeout(done, 100));
  }
  const queue = [...scenes].sort((a, b) => b.seconds - a.seconds);
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
      for (let scene = queue.shift(); scene; scene = queue.shift()) {
        const began = performance.now();
        const file = await film(browser, scene, every);
        console.log(`${file}  ${Math.round((performance.now() - began) / 1000)} s of work`);
      }
      await browser.close();
    }),
  );
} finally {
  server.kill();
}
if (scenes.length === SCENES.length) {
  writeFileSync(`${WORK}/list.txt`, scenes.map(({ name }) => `file '${name}.mp4'`).join("\n"));
  const out = every === 1 ? OUT : `${WORK}/draft.mp4`;
  const cut = PARTS.flatMap(([name, from, to]) => ["-ss", `${from}`, "-t", `${to - from}`, "-i", `${WORK}/${name}.mp4`]);
  const colors = "split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
  const jobs = [["-f", "concat", "-i", `${WORK}/list.txt`, "-c", "copy", "-movflags", "+faststart", out]];
  if (every === 1) jobs.push([...cut, "-filter_complex", `concat=n=${PARTS.length},fps=12,scale=960:-1:flags=lanczos,${colors}`, LOOP]);
  await Promise.all(jobs.map((job) => once(spawn("ffmpeg", ["-v", "error", "-y", ...job], { stdio: "inherit" }), "close")));
  console.log(`${out}  ${scenes.reduce((sum, { seconds }) => sum + seconds, 0).toFixed(1)} seconds`);
  for (const file of every === 1 ? [out, LOOP] : [out]) console.log(`${file}  ${(statSync(file).size / 1e6).toFixed(1)} MB`);
}
