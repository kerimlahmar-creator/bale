// Serves dist/ from /bale/, the way GitHub Pages will: plain files in a subfolder, and 404.html for every wrong address.
// Run: node tests/e2e/serve.ts [port] [folder]
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createGzip } from "node:zlib";

const ROOT = fileURLToPath(new URL(`../../${process.argv[3] ?? "dist"}/`, import.meta.url));
const FOLDER = "/bale/";
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
  ".webp": "image/webp",
};
const PACKED = new Set([".html", ".js", ".css", ".json"]);

createServer((ask, reply) => {
  const { pathname, search } = new URL(ask.url ?? "/", "http://localhost");
  if (!pathname.startsWith(FOLDER)) return void reply.writeHead(404).end("Not in the folder");
  let file = join(ROOT, normalize(decodeURIComponent(pathname.slice(FOLDER.length))));
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!pathname.endsWith("/")) return void reply.writeHead(301, { location: `${pathname}/${search}` }).end();
    file = join(file, "index.html");
  }
  const there = existsSync(file);
  if (!there) file = join(ROOT, "404.html");
  const type = extname(file);
  const pack = PACKED.has(type) && /gzip/.test(String(ask.headers["accept-encoding"]));
  const head = { "content-type": TYPES[type] ?? "application/octet-stream" };
  if (pack) {
    reply.writeHead(there ? 200 : 404, { ...head, "content-encoding": "gzip" });
    return void createReadStream(file).pipe(createGzip()).pipe(reply);
  }
  // Safari plays a film only from a server that can send a part of it.
  const { size } = statSync(file);
  const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? "") ?? [];
  const [start, end] = from ? [Number(from), Math.min(Number(to || size), size - 1)] : [0, size - 1];
  reply.writeHead(!there ? 404 : from ? 206 : 200, { ...head, "accept-ranges": "bytes", "content-length": end - start + 1, ...(from && { "content-range": `bytes ${start}-${end}/${size}` }) });
  createReadStream(file, { start, end }).pipe(reply);
}).listen(Number(process.argv[2] ?? 5187), "127.0.0.1");
