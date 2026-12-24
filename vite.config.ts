import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { LOST, lost } from "./src/site/lost.ts";
import { PAGES, type Page } from "./src/site/pages.ts";

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/** GitHub names the repository while it builds the site, so its links need no setting up. */
const { GITHUB_REPOSITORY } = process.env;
const repository = GITHUB_REPOSITORY ? `https://github.com/${GITHUB_REPOSITORY}` : "";
/** The picture that shows when someone shares a link. It has to be a whole address, so only GitHub's build has one. */
const preview = GITHUB_REPOSITORY?.replace(/^([^/]+)\/(.+)$/, (_, owner: string, name: string) => `https://${owner.toLowerCase()}.github.io/${name}/preview.png`);
const shared = preview && [
  `<meta property="og:image" content="${preview}" />`,
  `<meta property="og:image:alt" content="Rwanda’s used-clothing imports in 2015 and 2017, on a globe and as two bales" />`,
  `<meta name="twitter:card" content="summary_large_image" />`,
].join("\n    ");

/**
 * Made from the files in public/data. It goes at the end of their addresses, so that a browser that kept yesterday's
 * files never reads them with today's code.
 */
const version = readdirSync("public/data", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => `${entry.parentPath}/${entry.name}`)
  .sort()
  .reduce((hash, file) => hash.update(file).update(readFileSync(file)), createHash("sha256"))
  .digest("hex")
  .slice(0, 10);

const BACI = '<a href="https://www.cepii.fr/DATA_DOWNLOAD/baci/doc/baci_webpage.html">CEPII’s BACI</a>, version 202601';
/** Where the numbers of a page come from. One page has records of its own. */
const records = (page: Page) =>
  page.id === "rwanda"
    ? `Records: Rwanda’s own reports to <a href="https://comtradeplus.un.org/">the United Nations</a>, and for the similar countries ${BACI}.`
    : `Records: ${BACI}.`;

/** Fills in the template for one page. Links are relative, so the site works in any folder. */
function fill(template: string, page: Page): string {
  const root = page.folder ? "../" : "./";
  const links = PAGES.map((p) => {
    const words = p.short ? `<span class="wide">${p.link}</span><span class="narrow">${p.short}</span>` : p.link;
    return `<a href="${root}${p.folder}"${p === page ? ' aria-current="page"' : ""}>${words}</a>`;
  });
  return template
    .replaceAll("{{page}}", page.id)
    .replaceAll("{{root}}", root)
    .replaceAll("{{title}}", escape(page.title))
    .replaceAll("{{description}}", escape(page.description))
    .replaceAll("{{preview}}", shared ?? "")
    .replaceAll("{{links}}", links.join("\n        "))
    .replaceAll("{{records}}", records(page))
    .replaceAll("{{code}}", repository && `<p><a href="${repository}">The code, the data and the tests</a> are on GitHub.</p>`)
    .replaceAll('"./assets/', `"${root}assets/`);
}

/** GitHub Pages only serves files, so each address needs its own index.html, made from the one in this folder. */
function pages(): Plugin {
  return {
    name: "bale-pages",
    transformIndexHtml: {
      order: "pre",
      handler(html, { server, originalUrl = "/" }) {
        if (!server) return html; // the build fills in all five below, once the names of the files are known
        const folder = originalUrl.replace(/[?#].*/, "").replace(/^\/|index\.html$/g, "").replace(/([^/])$/, "$1/");
        return fill(html, PAGES.find((p) => p.folder === folder) ?? PAGES[0]!);
      },
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        const built = bundle["index.html"];
        if (built?.type !== "asset") throw new Error("The build made no index.html");
        const template = String(built.source);

        // What a page needs before it can show anything, so that the browser asks for it straight away.
        const fonts = Object.keys(bundle).filter((file) => /-latin-w[a-z]+-normal.*\.woff2$/.test(file));
        const font = (file: string) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="./${file}" />`;
        const script = (file: string) => `<link rel="modulepreload" crossorigin href="./${file}" />`;
        const data = (file: string) => `<link rel="preload" as="fetch" crossorigin href="{{root}}data/${file}?v=${version}" />`;

        for (const page of PAGES) {
          const chunk = Object.values(bundle).find((c) => c.type === "chunk" && c.facadeModuleId?.endsWith(`/pages/${page.id}.tsx`));
          const scripts = chunk?.type === "chunk" ? [chunk.fileName, ...chunk.imports].filter((file) => !template.includes(file)) : [];
          const early = [...fonts.map(font), ...scripts.map(script), ...(page.early ?? []).map(data)].join("\n    ");
          const source = fill(template.replace("</title>", `</title>\n    ${early}`), page);
          if (page.folder) this.emitFile({ type: "asset", fileName: `${page.folder}index.html`, source });
          else built.source = source;
        }
        this.emitFile({ type: "asset", fileName: "404.html", source: lost(fill(template, LOST)) });
      },
    },
  };
}

/**
 * scripts/score.ts and scripts/forecast.ts write these once, late. While one is missing the site gets `null` in its
 * place, so that a page can say "not yet" without a failed request.
 */
const missing = () => ["scorecard.json", "forecast.json"].filter((file) => !existsSync(`public/data/${file}`));
function later(): Plugin {
  return {
    name: "bale-later",
    configureServer(server) {
      server.middlewares.use((ask, reply, next) => {
        if (!missing().some((file) => ask.url?.replace(/\?.*/, "") === `/data/${file}`)) return next();
        reply.setHeader("content-type", "application/json");
        reply.end("null");
      });
    },
    generateBundle() {
      for (const file of missing()) this.emitFile({ type: "asset", fileName: `data/${file}`, source: "null" });
    },
  };
}

// Relative paths, so the built site works at any address, GitHub Pages included.
export default defineConfig({
  base: "./",
  define: { __REPOSITORY__: JSON.stringify(repository), __DATA__: JSON.stringify(version) },
  plugins: [react(), pages(), later()],
  worker: { format: "es" },
  // three.js is one piece of 530 kB. It has a chunk to itself, which only loads once the page can be read.
  build: { chunkSizeWarningLimit: 600 },
});
