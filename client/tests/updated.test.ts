import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { caseStudySlugs, chapterSlugs, noteSlugs, read } from "./content-files";
import { UPDATED } from "../src/data/updated";

/** /about for about.astro, /work for work/index.astro, / for index.astro; the 404 has no address. */
const pagePaths = (): string[] => [
  ...readdirSync(new URL("../src/pages", import.meta.url), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".astro") && file !== "404.astro" && !file.includes("["))
    .map((file) => `/${file.slice(0, -".astro".length)}`.replace(/\/?index$/, "") || "/"),
  // notes/[slug].astro makes one page per note, work/[slug].astro one per case study,
  // off-the-desk/[slug].astro one per chapter
  ...noteSlugs().map((slug) => `/notes/${slug}`),
  ...caseStudySlugs().map((slug) => `/work/${slug}`),
  ...chapterSlugs().map((slug) => `/off-the-desk/${slug}`),
];

describe("UPDATED", () => {
  test("dates every page, and only pages", () => {
    expect(Object.keys(UPDATED).sort()).toEqual(pagePaths().sort());
  });

  test("holds real past dates", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const [path, date] of Object.entries(UPDATED)) {
      expect(date, path).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10), path).toBe(date);
      expect(date <= today, path).toBe(true);
    }
  });

  test("dates a note, a case study or a chapter by the updated field of its file", () => {
    const pages = [
      ...noteSlugs().map((slug) => ["notes", slug, "notes"]),
      ...caseStudySlugs().map((slug) => ["work", slug, "work"]),
      ...chapterSlugs().map((slug) => ["chapters", slug, "off-the-desk"]),
    ];
    for (const [collection, slug, path] of pages) {
      const updated = read(collection, slug).match(/^\s*updated: (\S+)$/m)?.[1];
      expect(UPDATED[`/${path}/${slug}`], slug).toBe(updated);
    }
  });
});
