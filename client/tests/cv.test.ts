import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cvBody, cvFingerprint, cvPath } from "../src/lib/cv-source";
import type { Lang } from "../src/data/resume";

const client = (path: string): URL => new URL(`../${path}`, import.meta.url);
const read = (path: string): string => readFileSync(client(path), "utf8");
const LANGS: readonly Lang[] = ["en", "fr"];

describe("résumé PDFs", () => {
  test("match the data and the template they were printed from", () => {
    const committed = JSON.parse(read("public/cv/fingerprint.json")) as Record<Lang, string>;
    for (const lang of LANGS) {
      if (cvFingerprint(lang, read) !== committed[lang]) {
        throw new Error(`CV out of date (${lang}): run \`bun run cv\` and commit public/cv`);
      }
    }
  });

  test("are PDF files of one page each", () => {
    for (const lang of LANGS) {
      const pdf = readFileSync(client(cvPath(lang))).toString("latin1");
      expect(pdf.startsWith("%PDF-")).toBe(true);
      expect(pdf.match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length).toBe(1);
    }
  });
});

describe("cvFingerprint", () => {
  test("ignores Windows line endings", () => {
    const crlf = (path: string): string => read(path).replace(/\n/g, "\r\n");
    expect(cvFingerprint("en", crlf)).toBe(cvFingerprint("en", read));
  });

  test("differs between languages", () => {
    expect(cvFingerprint("en", read)).not.toBe(cvFingerprint("fr", read));
  });
});

describe("cvBody", () => {
  test("keeps the résumé links and adds no script", () => {
    const body = cvBody("en");
    expect(body).toContain('<a href="https://livie.info/">Livie</a>');
    expect(body).toContain("<strong>6 analysts</strong>");
    expect(body).not.toContain("<script");
  });

  test("uses the standard headings of each language", () => {
    for (const heading of ["Summary", "Work Experience", "Projects", "Education", "Skills", "Languages and certifications"]) expect(cvBody("en")).toContain(`<h2>${heading}</h2>`);
    for (const heading of ["Profil", "Expérience professionnelle", "Projets", "Formation", "Compétences", "Langues et certifications"]) expect(cvBody("fr")).toContain(`<h2>${heading}</h2>`);
  });

  test("puts the contact details in the body", () => {
    for (const lang of LANGS) expect(cvBody(lang)).toContain('<a href="mailto:hello@pierre.engineering">');
  });
});
