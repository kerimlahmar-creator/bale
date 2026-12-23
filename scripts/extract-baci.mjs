// Reads CEPII's BACI zip as a stream and keeps only what this project needs.
// The zip is 2.4 GB and unpacks to far more, so nothing is written to disk unpacked.
//
//   https://www.cepii.fr/DATA_DOWNLOAD/baci/data/BACI_HS92_V202601.zip
//   SHA-256 43259580059fa83e17fcdb6866e7b7f39aaf0dd50277cfe494a1ed05a4844faf
//
//   node scripts/extract-baci.mjs data-raw/baci/BACI_HS92_V202601.zip
//
// Several years are read at once, one process each. Writes to data/:
//   used-clothing-flows.csv   HS 630900 by year, exporter, importer (thousand US$, tonnes)
//   baci-countries.csv        BACI's country codes
import { execFileSync, fork, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const [zip, only] = process.argv.slice(2);
if (!zip) {
  console.error("usage: node scripts/extract-baci.mjs <BACI zip>");
  process.exit(1);
}

/** Reads one year's file line by line. Fields are t,i,j,k,v,q with stray spaces and "NA". */
function eachLine(name, onLine) {
  return new Promise((resolve, reject) => {
    const child = spawn("unzip", ["-p", zip, name], { stdio: ["ignore", "pipe", "inherit"] });
    let rest = "";
    child.stdout.setEncoding("latin1");
    child.stdout.on("data", (chunk) => {
      const text = rest + chunk;
      let start = 0;
      let end;
      while ((end = text.indexOf("\n", start)) !== -1) {
        onLine(text.slice(start, end));
        start = end + 1;
      }
      rest = text.slice(start);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (rest) onLine(rest);
      if (code === 0) resolve();
      else reject(new Error(`unzip failed on ${name}: ${code}`));
    });
  });
}

async function readYear(name) {
  const year = Number(name.match(/_Y(\d{4})_/)[1]);
  const used = [];
  let rows = 0;
  let header = true;
  await eachLine(name, (line) => {
    if (header) {
      header = false;
      if (!/^t,i,j,k,v,q/.test(line.replaceAll('"', "").trim())) throw new Error(`Unexpected columns in ${name}: ${line}`);
      return;
    }
    if (!line) return;
    rows++;
    const [, i, j, kRaw, v, q] = line.split(",");
    const k = kRaw.trim().replaceAll('"', "").padStart(6, "0");
    if (k !== "630900") return;
    const tonnes = Number(q); // NaN when BACI has no weight
    used.push(`${year},${i.trim()},${j.trim()},${Number(v)},${Number.isNaN(tonnes) ? "" : tonnes}`);
  });
  return { year, rows, used };
}

if (only) {
  const result = await readYear(only);
  process.send(result, () => process.exit(0));
} else {
  const names = execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).split("\n").filter(Boolean);
  const queue = names.filter((n) => /_Y\d{4}_/.test(n)).sort();
  const results = [];
  const work = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const result = await new Promise((resolve, reject) => {
        const child = fork(fileURLToPath(import.meta.url), [zip, name]);
        let got;
        child.on("message", (m) => (got = m));
        child.on("exit", (code) => (got ? resolve(got) : reject(new Error(`${name} failed (${code})`))));
      });
      console.log(`${result.year}: ${result.rows} rows read, ${result.used.length} used-clothing flows`);
      results.push(result);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 3) }, work));
  results.sort((a, b) => a.year - b.year);

  mkdirSync("data", { recursive: true });
  const lines = ["year,exporter,importer,value_kusd,tonnes", ...results.flatMap((r) => r.used)];
  writeFileSync(join("data", "used-clothing-flows.csv"), lines.join("\n") + "\n");
  const codes = names.find((n) => /country_codes/.test(n));
  writeFileSync(join("data", "baci-countries.csv"), execFileSync("unzip", ["-p", zip, codes]));
}
