// Serves dist/ from /bale/, the way GitHub Pages will: plain files in a subfolder, and 404.html for every wrong address.
// Run: node tests/e2e/serve.ts [port] [folder]
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { createGzip } from "node:zlib";

const ROOT = new URL(`../../${process.argv[3] ?? "dist"}/`, import.meta.url).pathname;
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
  let file = join(decodeURIComponent(ROOT), normalize(decodeURIComponent(pathname.slice(FOLDER.length))));
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!pathname.endsWith("/")) return void reply.writeHead(301, { location: `${pathname}/${search}` }).end();
    file = join(file, "index.html");
  }
  const there = existsSync(file);
  if (!there) file = join(ROOT, "404.html");
  const type = extname(file);
  const pack = PACKED.has(type) && /gzip/.test(String(ask.headers["accept-encoding"]));
  reply.writeHead(there ? 200 : 404, { "content-type": TYPES[type] ?? "application/octet-stream", ...(pack && { "content-encoding": "gzip" }) });
  const body = createReadStream(file);
  if (pack) body.pipe(createGzip()).pipe(reply);
  else body.pipe(reply);
}).listen(Number(process.argv[2] ?? 5187), "127.0.0.1");
