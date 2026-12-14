// Prints the résumé, in English and French, to public/cv/ with a headless Chrome, from
// brand/cv.html and src/lib/cv-source.ts, then records each PDF's fingerprint for tests/cv.test.ts.
// Run with `bun run cv` after changing the résumé data or its template, and commit public/cv.
// Set CHROME to the browser binary if it is not in the default place.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CV_TITLE, cvBody, cvFingerprint, cvPath } from "../src/lib/cv-source";
import type { Lang } from "../src/data/resume";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LANGS: readonly Lang[] = ["en", "fr"];
const client = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (path: string): string => readFileSync(client(path), "utf8");

const pageCount = (pdf: string): number => readFileSync(pdf).toString("latin1").match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0;

function print(lang: Lang): void {
  // a sibling file, so the relative links to cv.css and the fonts still resolve
  const page = client(`brand/.render-cv-${lang}.html`);
  const out = client(cvPath(lang));
  writeFileSync(page, read("brand/cv.html").replace("{{lang}}", lang).replace("{{title}}", CV_TITLE[lang]).replace("<!-- cv -->", cvBody(lang)));
  try {
    execFileSync(CHROME, [
      "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--allow-file-access-from-files",
      "--virtual-time-budget=4000", `--print-to-pdf=${out}`, `file://${page}`,
    ], { stdio: "ignore" });
  } finally {
    rmSync(page, { force: true });
  }
  const pages = pageCount(out);
  if (pages !== 1) throw new Error(`${cvPath(lang)} has ${pages} pages, the résumé must fit on one`);
  console.info(`cv: ${lang} -> ${cvPath(lang)}`);
}

if (!existsSync(CHROME)) {
  console.error(`Chrome not found at ${CHROME}, set CHROME to its binary`);
  process.exit(1);
}
mkdirSync(client("public/cv"), { recursive: true });
for (const lang of LANGS) print(lang);
const fingerprints = Object.fromEntries(LANGS.map((lang) => [lang, cvFingerprint(lang, read)]));
writeFileSync(client("public/cv/fingerprint.json"), `${JSON.stringify(fingerprints, null, 2)}\n`);
console.info("cv: public/cv/fingerprint.json");
