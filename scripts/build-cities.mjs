// Builds data/cities.tsv.gz from GeoNames (CC BY 4.0, https://www.geonames.org).
//
//   node scripts/build-cities.mjs <dir-with-geonames-files>
//
// The directory needs: cities15000.zip, alternateNamesV2.zip, admin1CodesASCII.txt
// alternateNamesV2.zip is optional (~200 MB): without it there are no per-language names, but search
// still matches names in any language through the cities file's own alternate names.
// Output columns: id, name, name_en, name_es, name_pt, country, admin1, lat, lon, population, search
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import zlib from "node:zlib";

const dir = process.argv[2];
if (!dir) throw new Error("usage: node scripts/build-cities.mjs <dir>");

const lines = (zip, entry) => readline.createInterface({ input: spawn("unzip", ["-p", path.join(dir, zip), entry]).stdout, crlfDelay: Infinity });
const clean = (s) => (s ?? "").replace(/[\t\n\r]/g, " ").trim();

const LATIN = /^[\p{Script=Latin}\s'.\-]+$/u;
/** Lowercase, no accents: what the search box compares against. */
const fold = (s) => clean(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// 1. Cities with population >= 15,000.
const cities = new Map();
for await (const line of lines("cities15000.zip", "cities15000.txt")) {
  const c = line.split("\t");
  // 0 id, 1 name, 2 ascii, 3 alternates, 4 lat, 5 lon, 8 country, 10 admin1, 14 population
  const latin = (c[3] ?? "").split(",").filter((n) => n.length >= 3 && LATIN.test(n));
  const search = [...new Set([c[1], c[2], ...latin].map(fold).filter(Boolean))];
  cities.set(c[0], { id: c[0], name: clean(c[1]), country: c[8], admin1: c[10], lat: c[4], lon: c[5], pop: c[14] || "0", names: {}, search });
}
console.log("cities", cities.size);

// 2. Preferred names in en / es / pt. Short names and historic names are skipped.
const LANGS = new Set(["en", "es", "pt"]);
if (fs.existsSync(path.join(dir, "alternateNamesV2.zip"))) for await (const line of lines("alternateNamesV2.zip", "alternateNamesV2.txt")) {
  // 0 altId, 1 geonameid, 2 lang, 3 name, 4 preferred, 5 short, 6 colloquial, 7 historic
  const a = line.split("\t");
  if (!LANGS.has(a[2])) continue;
  const city = cities.get(a[1]);
  if (!city || a[5] === "1" || a[6] === "1" || a[7] === "1") continue;
  const prev = city.names[a[2]];
  if (!prev || (a[4] === "1" && !prev.preferred)) city.names[a[2]] = { name: clean(a[3]), preferred: a[4] === "1" };
}

// 3. Region names (English/ASCII only) to tell apart cities with the same name.
const admin1 = new Map();
for (const line of fs.readFileSync(path.join(dir, "admin1CodesASCII.txt"), "utf8").split("\n")) {
  const [code, name] = line.split("\t");
  if (code) admin1.set(code, clean(name));
}

const rows = [...cities.values()]
  .sort((a, b) => Number(b.pop) - Number(a.pop))
  .map((c) =>
    [c.id, c.name, c.names.en?.name ?? "", c.names.es?.name ?? "", c.names.pt?.name ?? "", c.country, admin1.get(`${c.country}.${c.admin1}`) ?? "", c.lat, c.lon, c.pop, `|${[...new Set([...c.search, ...Object.values(c.names).map((n) => fold(n.name))])].join("|")}|`].join("\t"),
  );

const out = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "data", "cities.tsv.gz");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zlib.gzipSync(rows.join("\n") + "\n", { level: 9 }));
console.log("wrote", out, fs.statSync(out).size, "bytes,", rows.length, "rows");
