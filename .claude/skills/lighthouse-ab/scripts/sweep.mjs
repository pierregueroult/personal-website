// Visits every page at one width and reports sideways overflow and console errors (CSP blocks
// show up there). Scrolls each page so scroll-triggered content is laid out before measuring.
// usage: node sweep.mjs <base-url> [width=390] [mode: plain | ink | lettering]
// The pages come from <base-url>/sitemap-0.xml.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [base, widthArg = "390", mode = "plain"] = process.argv.slice(2);
if (!base) { process.stderr.write("usage: node sweep.mjs <base-url> [width] [plain|ink|lettering]\n"); process.exit(2); }
const root = base.replace(/\/$/, "");
const width = Number(widthArg);

// Every page the site lists in its sitemap, plus the 404 page: a hand-kept list goes stale.
const res = await fetch(`${root}/sitemap-0.xml`);
const listed = res.ok ? [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname) : [];
// No sitemap means nothing to visit: say so rather than report a clean sweep of nothing
if (listed.length === 0) { process.stderr.write(`no page listed in ${root}/sitemap-0.xml (${res.status})\n`); process.exit(2); }
const PAGES = listed.concat("/404");

// An element overflows when it ends past the viewport and no ancestor scrolls or clips it.
const probe = `
  for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
  const vw = document.documentElement.clientWidth;
  const contained = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return true; return false; };
  const out = [...document.querySelectorAll("main *, footer *")].filter((el) => {
    if (el.closest("svg") && el.tagName !== "svg") return false;
    const r = el.getBoundingClientRect();
    return r.right > vw + 1 && !contained(el) && ![...el.children].some((c) => c.getBoundingClientRect().right > vw + 1);
  }).map((el) => el.tagName.toLowerCase() + "." + String(el.className.baseVal ?? el.className).split(" ")[0] + " right " + Math.round(el.getBoundingClientRect().right));
  return [location.pathname, [...new Set(out)].slice(0, 5)];`;

const setMode = mode === "plain"
  ? "localStorage.clear(); return 1"
  : `localStorage.clear(); localStorage.setItem(${JSON.stringify(mode)}, "on"); return 1`;

const steps = [{ go: `${root}/`, settle: 300 }, { eval: setMode }];
for (const page of PAGES) steps.push({ go: root + page, settle: 1500 }, { eval: probe });
steps.push({ eval: "localStorage.clear(); return 0" });

const plan = join(mkdtempSync(join(tmpdir(), "sweep-")), "plan.json");
writeFileSync(plan, JSON.stringify({ width, height: 844, touch: width < 600, reducedMotion: false, steps }));
const output = execFileSync("node", [join(dirname(fileURLToPath(import.meta.url)), "cdp.mjs"), plan], { encoding: "utf8" });

let clean = true;
for (const line of output.split("\n")) {
  if (!line.startsWith("EVAL [")) continue;
  const [path, overflowing] = JSON.parse(line.slice(5));
  if (overflowing.length) { clean = false; console.log(`overflow ${path}: ${overflowing.join(", ")}`); }
}
const logs = JSON.parse(output.slice(output.indexOf("LOGS ") + 5));
// /404 answers 404 on purpose: that one console line is expected.
const errors = logs.filter((entry) => !/status of 404.*\/404$/.test(entry.trim()));
for (const entry of errors) { clean = false; console.log(`console ${entry}`); }
console.log(clean ? `clean at ${width} px, ${mode}` : `issues at ${width} px, ${mode}`);
process.exit(clean ? 0 : 1);
