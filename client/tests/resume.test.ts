import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { RESUME, formatMonth } from "../src/data/resume";

const isText = (value: object): boolean => {
  const keys = Object.keys(value).sort();
  return keys.length === 2 && keys[0] === "en" && keys[1] === "fr";
};

/** Every string in the résumé, and every bilingual text in it. */
function walk(value: unknown, strings: string[], texts: Record<string, unknown>[]): void {
  if (typeof value === "string") strings.push(value);
  else if (Array.isArray(value)) value.forEach((item) => walk(item, strings, texts));
  else if (value && typeof value === "object") {
    if (isText(value)) texts.push(value as Record<string, unknown>);
    Object.values(value).forEach((item) => walk(item, strings, texts));
  }
}

describe("RESUME", () => {
  const strings: string[] = [];
  const texts: Record<string, unknown>[] = [];
  walk(RESUME, strings, texts);

  test("every text has an English and a French version", () => {
    expect(texts.length).toBeGreaterThan(20);
    for (const text of texts) {
      expect(typeof text.en === "string" && text.en.trim().length > 0).toBe(true);
      expect(typeof text.fr === "string" && text.fr.trim().length > 0).toBe(true);
    }
  });

  test("markup is limited to links and strong", () => {
    for (const value of strings) {
      for (const tag of value.match(/<\/?([a-z]+)/g) ?? []) expect(["<a", "</a", "<strong", "</strong"]).toContain(tag);
    }
  });

  test("links point to https addresses", () => {
    for (const value of strings) {
      for (const [, href] of value.matchAll(/<a href="([^"]*)"/g)) expect(href).toStartWith("https://");
    }
  });

  test("has no template placeholder left in its text", () => {
    for (const value of strings) expect(value).not.toContain("${");
  });

  test("never offers the international internship", () => {
    for (const value of strings) expect(value).not.toMatch(/internship|stage à l'international/i);
  });
});

describe("formatMonth", () => {
  test("writes months in each language", () => {
    expect(formatMonth("2025-09", "en")).toBe("Sep 2025");
    expect(formatMonth("2025-09", "fr")).toBe("sept. 2025");
    expect(formatMonth("now", "en")).toBe("present");
    expect(formatMonth("now", "fr")).toBe("aujourd'hui");
  });
});

describe("/about", () => {
  test("links both résumés and has no print button", () => {
    const page = readFileSync(new URL("../src/pages/about.astro", import.meta.url), "utf8");
    expect(page).toContain("/cv/pierre-gueroult-cv-en.pdf");
    expect(page).toContain("/cv/pierre-gueroult-cv-fr.pdf");
    expect(page).not.toContain("data-print");
    expect(page).not.toContain("print-only");
  });
});
