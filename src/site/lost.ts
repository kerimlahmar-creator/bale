// The page for a wrong address. GitHub Pages shows 404.html for all of them, however deep, and leaves the address as it
// is. vite.config.ts makes the file. It is plain HTML with one short script, which finds the rest of the site.
import { cloth, threads } from "./bale/cloth.ts";
import { PAGES, type Page } from "./pages.ts";

/** What the template wants to know. It is none of the five, so no link in the header is marked. */
export const LOST: Page = { ...PAGES[0]!, title: "Bale: no such page", description: "There is no page at this address." };

/** As wide as the widest page. A narrower one shows as much of the bale as fits. */
const [WIDE, HIGH, GAP] = [1576, 84, 160];
/** A bale like all the others, but there is no name on its tag. */
function bale(): string {
  const { d, wires } = cloth(WIDE, GAP, HIGH);
  const folds = threads(2 * GAP, HIGH).map((t) => `<path d="${t.d}" fill="none" stroke="${t.light ? "#fff" : "#000"}" stroke-opacity="0.2" stroke-width="${t.thick ? 1.6 : 0.8}"/>`);
  return `<svg viewBox="0 -8 ${WIDE} ${HIGH + 16}" preserveAspectRatio="xMinYMid slice" aria-hidden="true">
          <pattern id="folds" y="-8" width="${2 * GAP}" height="${HIGH + 16}" viewBox="0 -8 ${2 * GAP} ${HIGH + 16}" patternUnits="userSpaceOnUse">${folds.join("")}</pattern>
          <path d="${d}" fill="var(--offcut)"/>
          <path d="${d}" fill="url(#folds)"/>
          <path d="${wires.map((x) => `M${x},1V${HIGH - 1}`).join("")}" stroke="var(--ink)" stroke-width="2.5"/>
          <rect x="${GAP + 24}" y="${HIGH / 2 - 14}" width="${GAP - 48}" height="28" fill="var(--cotton)"/>
        </svg>`;
}

const STYLE = `<style>
      .lost { padding-top: 32px; }
      .lost svg { display: block; width: 100%; height: ${HIGH + 16}px; margin-bottom: 24px; }
      .lost .lead { margin: 12px 0 28px; }
      .lost ul { max-width: 920px; padding: 0; border-top: 2px solid; list-style: none; }
      .lost li { display: flex; flex-wrap: wrap; column-gap: 24px; padding: 6px 0; border-bottom: 1px solid var(--seam); }
      .lost li a { flex: 0 0 96px; padding: 6px 0; font-weight: 700; }
      .lost li span { flex: 1 1 300px; padding: 6px 0; text-wrap: pretty; }
      @media (max-width: 699px) { .lost { padding-top: 20px; } .lost li a { padding: 10px 0 0; } }
    </style>`;

/** The site is in a folder on GitHub, and in /bale/ on any address that has one. On a domain of its own it is at the top. */
const FIND = (files: string) => `<script>
      const folder = location.pathname.split("/")[1];
      const base = document.createElement("base");
      base.href = folder === "bale" || location.hostname.endsWith(".github.io") ? "/" + folder + "/" : "/";
      document.head.append(base);
      document.write('${files}'); // only now, or the browser would look for them in the wrong place
    </script>`;

/** Turns the front page, as it was built, into the page for a wrong address. */
export function lost(front: string): string {
  const files = front.match(/<link rel="stylesheet".*?>/g)!.join("");
  return front
    .replace(/<link rel="stylesheet".*?>/g, "")
    .replace(/<script type="module".*?<\/script>/, `${FIND(files)}\n    ${STYLE}`)
    .replace(/<a class="skip".*?<\/a>/, "") // with a base, it would lead to the front page
    .replace(
      /(<main.*?>)(<\/main>)/,
      `$1
      <div class="frame lost">
        ${bale()}
        <h1 class="heading">There is no page at this address</h1>
        <p class="lead">It may have a typing mistake, or it may come from an old link. Bale has five pages.</p>
        <ul>
          ${PAGES.map((p) => `<li><a href="./${p.folder}">${p.link}</a> <span>${p.description}</span></li>`).join("\n          ")}
        </ul>
      </div>
    $2`,
    );
}
