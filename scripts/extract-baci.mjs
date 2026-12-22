// Reads CEPII's BACI zip as a stream and keeps only what this project needs.
// The zip is 2.4 GB and unpacks to far more, so nothing is written to disk unpacked.
//
//   node scripts/extract-baci.mjs data-raw/baci/BACI_HS92_V202601.zip
//
// Several years are read at once, one process each. Writes to data/:
//   used-clothing-flows.csv   HS 630900 by year, exporter, importer (thousand US$, tonnes)
//   rags-flows.csv            HS 6310 (rags), same columns
//   importer-year.csv         each importer's new clothing (HS 61+62), footwear (HS 64) and all goods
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

const round = (x) => +x.toFixed(3);

async function readYear(name) {
  const year = Number(name.match(/_Y(\d{4})_/)[1]);
  const used = [];
  const ragPairs = new Map();
  const importers = new Map();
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
    const value = Number(v);
    const tonnes = Number(q); // NaN when BACI has no weight
    let sum = importers.get(j);
    if (!sum) importers.set(j, (sum = [0, 0, 0, 0, 0]));
    sum[4] += value;
    const chapter = k.slice(0, 2);
    if (chapter === "61" || chapter === "62") {
      sum[0] += value;
      if (tonnes) sum[1] += tonnes;
    } else if (chapter === "64") {
      sum[2] += value;
      if (tonnes) sum[3] += tonnes;
    } else if (k === "630900") {
      used.push(`${year},${i.trim()},${j.trim()},${value},${Number.isNaN(tonnes) ? "" : tonnes}`);
    } else if (k.startsWith("6310")) {
      const key = `${i.trim()},${j.trim()}`;
      const old = ragPairs.get(key) ?? [0, 0];
      ragPairs.set(key, [old[0] + value, old[1] + (tonnes || 0)]);
    }
  });
  return {
    year,
    rows,
    used,
    rags: [...ragPairs].map(([key, [v, q]]) => `${year},${key},${round(v)},${round(q)}`),
    totals: [...importers].map(([j, s]) => [year, j.trim(), ...s.map(round)].join(",")),
  };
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
  const write = (file, header, key) =>
    writeFileSync(join("data", file), [header, ...results.flatMap((r) => r[key])].join("\n") + "\n");
  write("used-clothing-flows.csv", "year,exporter,importer,value_kusd,tonnes", "used");
  write("rags-flows.csv", "year,exporter,importer,value_kusd,tonnes", "rags");
  write(
    "importer-year.csv",
    "year,importer,new_clothing_kusd,new_clothing_tonnes,footwear_kusd,footwear_tonnes,all_goods_kusd",
    "totals",
  );
  const codes = names.find((n) => /country_codes/.test(n));
  writeFileSync(join("data", "baci-countries.csv"), execFileSync("unzip", ["-p", zip, codes]));
}
