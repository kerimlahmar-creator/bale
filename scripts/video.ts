// Films the built site for public/film/silent.mp4, and cuts the moving picture in the README from it.
// GitHub doesn't play a file this big, so the README links to the site's copy.
//
//   npm run build && node scripts/video.ts     all of it, which needs ffmpeg
//   node scripts/video.ts --draft lab          one scene, with a tenth of the pictures
//   node scripts/video.ts --join               puts the scenes together again, after one was filmed alone
//
// The years run four times as fast as on the site, the globe turns half as fast, and waiting for files and the model is
// cut. The camera is scripts/film.ts.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { globe, globeAlone, go, hero, middle, shoot, without, words, type Scene } from "./film.ts";

const WORK = "node_modules/.cache/video";
const OUT = "public/film/silent.mp4";
/** GitHub shows no film inside a README, so that has a GIF of these parts: the scene, and from which second to which. */
const LOOP = "docs/pictures/bale.gif";
const PARTS = [["world", 1, 9.4], ["rwanda", 0.6, 3.6], ["lab", 1.6, 7]] as const;

const SCENES: Scene[] = [
  {
    name: "world",
    address: "?place=world&years=1995",
    window: [1764, 810],
    seconds: 11.8,
    words: [
      [0, "Where do the world’s used clothes go?"],
      [3.4, "Bale maps 30 years of the trade, country by country."],
      [7.3, "In 2016 Rwanda raised its tariff on them to $2.50 a kilo."],
    ],
    view: [
      { at: 0, to: [0, 0, 1764, 0] },
      { at: 7.3, takes: 1.6, to: hero(".globe canvas", 2, { under: true }) },
    ],
    pointer: [
      { at: 0, to: [700, 520] },
      { at: 0.3, takes: 0.8, to: middle(".strip-play") },
      { at: 7.3, takes: 0.01, to: [-99, -99] },
    ],
    press: [
      [1.2, 1.3],
      [6.42, 6.52],
    ],
    does: [
      [0, without(".intro .button")],
      [7.3, go("?place=RWA&years=2016")],
    ],
    speed: (t) => (t > 1.3 && t < 6.4 ? 4 : t > 7.3 && t < 8.9 ? 0.5 : 1),
  },
  {
    name: "rwanda",
    address: "rwanda/",
    window: [960, 600],
    seconds: 8.6,
    words: [
      [0, "Imports fell the month it began, by more than half."],
      [4.4, "On paper, most of the rest went on to DR Congo."],
    ],
    view: [
      { at: 0, to: hero(".layer-months .titled:first-of-type, .layer-months svg > g:first-of-type", 16, { under: true }) },
      { at: 4.4, to: hero(".layer-year .bale", 14, { wide: 440, under: true }) },
    ],
    does: [[0, without(".layer-months .titled:nth-of-type(2), .layer-months svg > g:nth-of-type(2), .picture .place, .layer-year .key, .layer-year .columns", ".layer { transition: none }")]],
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
      { at: 4.6, takes: 1.4, to: hero(".bales-drawn", 14, { under: true }) },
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
    does: [[4.6, without(".head, .picture > .note, .bales .key, .precedent")]],
  },
  {
    name: "scorecard",
    address: "scorecard/",
    window: [1280, 587],
    seconds: 3.6,
    words: [[0, "Is the model right? Most tests can’t tell."]],
    view: [{ at: 0, to: [0, 0, 1280, 0] }],
    scroll: [
      { at: 0, to: [62] },
      { at: 1.3, takes: 2, to: words("A case already seen: Rwanda", 580) },
    ],
  },
  {
    name: "miss",
    address: "scorecard/",
    // Narrow, so that the test is large.
    window: [640, 1300],
    seconds: 3.4,
    words: [[0, "It missed the one that could."]],
    view: [{ at: 0, to: hero("#DZA-2002", 12, { under: true }) }],
    scroll: [{ at: 0, to: words("Big tariff changes on record", 360) }],
  },
  {
    name: "end",
    address: "?place=world&years=2023",
    window: [1440, 660],
    seconds: 3.5,
    does: [[0, globeAlone]],
    view: [
      { at: 0, to: globe(445, 1334, 562) },
      { at: 0, takes: 3.5, to: globe(458, 1334, 562) },
    ],
    card: "<h1>Bale</h1><p>The world’s used-clothing trade, 1995 to 2024</p><p>Built with AI,<br>free and open source</p><small>Trade data: CEPII BACI and Rwanda’s own reports.<br>Map: Natural Earth.</small>",
  },
];

const asked = process.argv.slice(2).filter((word) => !word.startsWith("--"));
const every = process.argv.includes("--draft") ? 10 : 1;
const scenes = SCENES.filter(({ name }) => !asked.length || asked.includes(name));
const join = process.argv.includes("--join");
if (!join) await shoot(scenes, every, WORK);
if (join || scenes.length === SCENES.length) {
  mkdirSync("public/film", { recursive: true });
  writeFileSync(`${WORK}/list.txt`, SCENES.map(({ name }) => `file '${name}.mp4'`).join("\n"));
  const out = every === 1 ? OUT : `${WORK}/draft.mp4`;
  const cut = PARTS.flatMap(([name, from, to]) => ["-ss", `${from}`, "-t", `${to - from}`, "-i", `${WORK}/${name}.mp4`]);
  const colors = "split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
  const jobs = [["-f", "concat", "-i", `${WORK}/list.txt`, "-c", "copy", "-movflags", "+faststart", out]];
  if (every === 1) jobs.push([...cut, "-filter_complex", `concat=n=${PARTS.length},fps=12,scale=960:-1:flags=lanczos,${colors}`, LOOP]);
  await Promise.all(jobs.map((job) => once(spawn("ffmpeg", ["-v", "error", "-y", ...job], { stdio: "inherit" }), "close")));
  console.log(`${out}  ${scenes.reduce((sum, { seconds }) => sum + seconds, 0).toFixed(1)} seconds`);
  for (const file of every === 1 ? [out, LOOP] : [out]) console.log(`${file}  ${(statSync(file).size / 1e6).toFixed(1)} MB`);
}
