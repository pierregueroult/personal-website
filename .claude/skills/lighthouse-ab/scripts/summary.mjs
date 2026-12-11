// Medians of an ab.sh run, side A above side B, then what B fails that A passes.
// usage: node summary.mjs <out-dir> <tag> <pairs-file>
import { existsSync, readFileSync } from "node:fs";

const [dir, tag, pairsFile] = process.argv.slice(2);
const names = readFileSync(pairsFile, "utf8").split("\n")
  .map((line) => line.split("|")[0].trim())
  .filter((name) => name && !name.startsWith("#"));

const median = (values) => [...values].sort((x, y) => x - y)[Math.floor(values.length / 2)];
const load = (side, name) => [1, 2, 3, 4, 5, 6, 7, 8, 9]
  .map((i) => `${dir}/${tag}-${side}-${name}-${i}.json`)
  .filter(existsSync)
  .map((file) => JSON.parse(readFileSync(file, "utf8")));

const failing = (reports) => {
  const ids = new Set();
  for (const report of reports) {
    for (const key of ["accessibility", "best-practices", "seo"]) {
      for (const ref of report.categories[key].auditRefs) {
        const audit = report.audits[ref.id];
        if (ref.weight > 0 && audit.score !== null && audit.score < 1) ids.add(`${key}/${ref.id}`);
      }
    }
  }
  return ids;
};

for (const name of names) {
  const sides = { a: load("a", name), b: load("b", name) };
  for (const [side, reports] of Object.entries(sides)) {
    if (!reports.length) { console.log(`${name.padEnd(13)} ${side} no reports`); continue; }
    const score = (key) => median(reports.map((r) => Math.round(r.categories[key].score * 100)));
    const metric = (key) => Math.round(median(reports.map((r) => r.audits[key].numericValue)));
    const cls = median(reports.map((r) => r.audits["cumulative-layout-shift"].numericValue)).toFixed(4);
    const kib = Math.round(median(reports.map((r) => r.audits["total-byte-weight"].numericValue)) / 1024);
    console.log(`${name.padEnd(13)} ${side} n=${reports.length} perf ${score("performance")} a11y ${score("accessibility")} bp ${score("best-practices")} seo ${score("seo")}`
      + ` | FCP ${metric("first-contentful-paint")} LCP ${metric("largest-contentful-paint")} TBT ${metric("total-blocking-time")}`
      + ` SI ${metric("speed-index")} CLS ${cls} ${kib} KiB`);
  }
  if (sides.a.length !== sides.b.length) console.log(`${"".padEnd(13)}   uneven: ${sides.a.length} runs on A, ${sides.b.length} on B, a run failed`);
  const before = failing(sides.a);
  const regressions = [...failing(sides.b)].filter((id) => !before.has(id));
  if (regressions.length) console.log(`${"".padEnd(13)}   B fails, A passes: ${regressions.join(", ")}`);
}
