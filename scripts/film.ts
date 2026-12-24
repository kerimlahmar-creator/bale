// The camera: films scenes of the built site. scripts/video.ts says what to film.
//
// The picture is the real site in a frame, so a film can't show anything the site doesn't. The site's clock is moved
// by hand, a sixtieth of a second for every picture, so a film is smooth however slow the machine is.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readdirSync } from "node:fs";
import { chromium, type Browser, type Frame } from "@playwright/test";

declare global {
  interface Window {
    film: { hold(): void; tick(ms: number): Promise<void> };
  }
}

const PORT = 5196;
export const SITE = `http://127.0.0.1:${PORT}/bale/`;
export const FPS = 60;
export const [WIDTH, HEIGHT] = [1920, 1080];
/** Words have the top of the picture, down to here. */
const BAND = 196;
/** How many scenes are filmed at once. Each has its own Chrome. */
const AT_ONCE = 3;

/** Something moves to these numbers. A function finds them when its turn comes. It is slow at both ends, or `even`. */
type Step = { at: number; takes?: number; even?: boolean; to: number[] | ((site: Frame) => Promise<number[]>) };
export type Scene = {
  name: string;
  address: string;
  /** The size of the window that the site thinks it is in. */
  window: [width: number, height: number];
  seconds: number;
  /** Without words the site has the whole picture. */
  words?: [at: number, text: string][];
  /** What stands large in the top right corner, and small under it. It is read from the page. */
  sign?: { from: number; read: (site: Frame) => Promise<[large: string, small: string]> };
  /** Which part of that window fills the picture: left edge, top edge and width. The last number hides all to the left of it. */
  view: Step[];
  scroll?: Step[];
  /** Where the pointer is in the window, and when its button is down. */
  pointer?: Step[];
  press?: [from: number, to: number][];
  does?: [at: number, act: (site: Frame) => Promise<unknown>][];
  /** How many times faster than life the site runs. */
  speed?: (at: number) => number;
  /** The last scene has these words beside the globe. */
  card?: string;
};

/** Shows the globe this large, with its middle here in the picture. */
export const globe = (radius: number, x: number, y: number) => async (site: Frame) => {
  const [cx, cy, r] = await site.locator(".globe canvas").evaluate((e) => {
    const { left, top, width, height } = e.getBoundingClientRect();
    return [left + width / 2, top + height / 2, height * 0.439] as const;
  });
  const scale = radius / r;
  return [cx - x / scale, cy - y / scale, WIDTH / scale, cx - 1.4 * r];
};
/** Leaves nothing on the page but the globe and its names. */
export const globeAlone = (site: Frame) =>
  site.addStyleTag({ content: "body * { visibility: hidden } .globe, .globe :not(.key, .key *) { visibility: visible }" });
export const go = (address: string) => (site: Frame) =>
  site.evaluate((to) => {
    history.pushState(null, "", to);
    dispatchEvent(new PopStateEvent("popstate"));
  }, address);
/** Scrolls until the words are this far from the top of the window. */
export const words = (text: string, above: number) => async (site: Frame) => [
  await site
    .getByText(text)
    .first()
    .evaluate((e, a) => e.getBoundingClientRect().top + scrollY - a, above),
];
export const middle = (selector: string) => async (site: Frame) =>
  site
    .locator(selector)
    .first()
    .evaluate((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    });

/** Fills the picture with these parts of the page, with some room around them, and hides what is to the left of them.
    With `wide`, only so much of their left side has to fit. In a scene with words, the picture is what is `under` them. */
export const hero = (parts: string, room: number, { wide, under }: { wide?: number; under?: boolean } = {}) => async (site: Frame) => {
  const boxes = await site.locator(parts).evaluateAll((all) =>
    all.map((e) => {
      const { left, top, right, bottom } = e.getBoundingClientRect();
      return [left, top, -right, -bottom] as const;
    }),
  );
  const [left, top, right, bottom] = [0, 1, 2, 3].map((n) => Math.min(...boxes.map((box) => box[n]!))) as [number, number, number, number];
  const across = wide ?? -right - left;
  const shape = WIDTH / (HEIGHT - (under ? BAND : 0));
  const width = Math.max(across + 2 * room, (-bottom - top + 2 * room) * shape);
  return [left + (across - width) / 2, (top - bottom - width / shape) / 2, width, left - 4];
};
/** Hides parts of the page, such as those that the edge of the picture would cut. */
export const without = (parts: string, more = "") => (site: Frame) => site.addStyleTag({ content: `${parts} { visibility: hidden !important } ${more}` });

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

export function stage({ address, window: [width, height], words, card }: Scene): string {
  const font = (name: string) => `../assets/${readdirSync("dist/assets").find((file) => file.startsWith(name) && file.endsWith("woff2"))}`;
  return `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Archivo; src: url(${font("archivo-latin-wdth")}) format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: Stencil; src: url(${font("stick-no-bills-latin-wght")}) format("woff2"); font-weight: 200 800; }
* { margin: 0; box-sizing: border-box; }
body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: #fff; color: #16191a; font: 750 62px/1.1 Archivo; }
#words { height: ${BAND}px; padding: 0 72px; display: flex; align-items: center; border-bottom: 4px solid; }
#view { position: absolute; inset: ${words ? BAND : 0}px 0 0; overflow: hidden; }
iframe { width: ${width}px; height: ${height}px; border: 0; transform-origin: 0 0; }
svg { position: absolute; left: 0; top: 0; width: 34px; transform-origin: 0 0; pointer-events: none; }
#sign { position: absolute; right: 40px; top: 56px; min-width: 376px; font-size: 32px; font-weight: 600; font-variant-numeric: tabular-nums; }
#sign b { display: block; margin-bottom: 10px; font: 800 168px/0.95 Stencil; text-transform: uppercase; }
#card { position: absolute; left: 72px; top: 50%; width: 640px; translate: 0 -50%; }
#card h1 { font-size: 190px; font-weight: 800; line-height: 1; margin-left: -8px; }
#card p { font-size: 44px; font-weight: 600; line-height: 1.2; margin-top: 28px; text-wrap: balance; }
#card small { display: block; font-size: 25px; font-weight: 450; line-height: 1.4; margin-top: 56px; color: #4c544f; }
</style>
${words ? '<div id="words"></div>' : ""}
<div id="view"><iframe name="site" src="../${address}"></iframe>
<svg viewBox="-1 -1 15 23"><path d="M0 0V17l4.1-3.6 2.6 6.1 2.9-1.2L7 12.300h5.600z" fill="#16191a" stroke="#fff" stroke-width="1.300" stroke-linejoin="round"/></svg></div>
<div id="sign"><b></b><span></span></div>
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
    const part = step.takes ? Math.min(1, (t - step.at) / step.takes) : 1;
    const k = step.even ? part : ease(part);
    now = step.to.map((x, n) => (now[n] ?? x) + (x - (now[n] ?? x)) * k);
  }
  return now;
}

/** `every`: how many sixtieths of a second there are between two pictures. */
async function film(browser: Browser, scene: Scene, every: number, folder: string, crf: number): Promise<string> {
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

  const file = `${folder}/${scene.name}.mp4`;
  const color = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
  const tape = spawn(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "image2pipe", "-framerate", `${FPS / every}`, "-c:v", "png", "-i", "-"]
      .concat(["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", ...color])
      .concat(["-c:v", "libx264", "-preset", "slow", "-crf", `${crf}`, "-tune", "animation", file]),
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const camera = await context.newCDPSession(page);
  const acts = [...(scene.does ?? [])];
  let down = false;
  let hand: number[] = [];
  const top = scene.words ? BAND : 0;
  for (let n = 0; n < scene.seconds * FPS; n++) {
    const t = n / FPS;
    while (acts[0] && acts[0][0] <= t) await acts.shift()![1](site);
    if (scene.scroll) await site.evaluate((y) => scrollTo(0, y!), (await along(scene.scroll, t, site))[0]);
    const [x, y, w, from] = (await along(scene.view, t, site)) as [number, number, number, number];
    const scale = WIDTH / w;
    // First, so that the pointer lands where this picture has it.
    await page.evaluate(
      ([frame, clip]) => {
        const { style } = document.querySelector("iframe")!;
        style.transform = frame!;
        style.clipPath = clip!;
      },
      [`scale(${scale}) translate(${-x}px, ${-y}px)`, `inset(0 0 0 ${from}px)`],
    );
    if (scene.pointer) {
      const [px, py] = (await along(scene.pointer, t, site)) as [number, number];
      const next = [(px - x) * scale, (py - y) * scale];
      if (next.join() !== hand.join()) await page.mouse.move(next[0]!, top + next[1]!);
      hand = next;
      const press = scene.press?.some(([a, b]) => a <= t && t < b) ?? false;
      if (press !== down) await (press ? page.mouse.down() : page.mouse.up());
      down = press;
    }
    const speed = scene.speed?.(t) ?? 1;
    const ticks = Math.max(1, Math.round(speed));
    for (let k = 0; k < ticks; k++) await site.evaluate((ms) => window.film.tick(ms), (1000 / FPS / ticks) * speed);
    if (n % every) continue;
    const { from: comes = 0, read } = scene.sign ?? {};
    const sign = read && t >= comes ? await read(site) : ["", ""];
    await page.evaluate(
      ({ text, hand: [hx, hy], small, sign, seen }) => {
        const says = document.querySelector("#words");
        if (says && says.textContent !== text) says.textContent = text;
        const corner = document.querySelector<HTMLElement>("#sign")!;
        corner.style.opacity = `${seen}`;
        for (const [n, part] of [...corner.children].entries()) part.textContent = sign[n]!;
        const arrow = document.querySelector("svg")!;
        arrow.style.display = hx === undefined ? "none" : "";
        arrow.style.transform = `translate(${hx}px, ${hy}px) scale(${small ? 0.88 : 1})`;
      },
      {
        text: scene.words?.findLast(([at]) => at <= t)?.[1] ?? "",
        hand,
        small: down,
        sign,
        seen: Math.min(1, Math.max(0, t - comes) / 0.4),
      },
    );
    const { data } = await camera.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
    if (!tape.stdin.write(Buffer.from(data, "base64"))) await once(tape.stdin, "drain");
  }
  tape.stdin.end();
  await once(tape, "close");
  await context.close();
  return file;
}

/** Runs the built site while `work` needs it. */
export async function serving(work: () => Promise<unknown>) {
  const server = spawn(process.execPath, ["tests/e2e/serve.ts", String(PORT)], { stdio: "inherit" });
  try {
    for (let k = 0; !(await fetch(SITE).catch(() => undefined))?.ok; k++) {
      if (k > 50) throw new Error("The site did not start. Run `npm run build` first.");
      await new Promise((done) => setTimeout(done, 100));
    }
    await work();
  } finally {
    server.kill();
  }
}

/** Films every scene into its own file in `folder`. A lower `crf` is a sharper and larger file. */
export async function shoot(scenes: Scene[], every: number, folder: string, crf = 21) {
  mkdirSync(folder, { recursive: true });
  const queue = [...scenes].sort((a, b) => b.seconds - a.seconds);
  await serving(() =>
    Promise.all(
      Array.from({ length: AT_ONCE }, async () => {
        const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
        for (let scene = queue.shift(); scene; scene = queue.shift()) {
          const began = performance.now();
          const file = await film(browser, scene, every, folder, crf);
          console.log(`${file}  ${Math.round((performance.now() - began) / 1000)} s of work`);
        }
        await browser.close();
      }),
    ),
  );
}
