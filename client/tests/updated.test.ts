import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { PUBLISHED_NOTES } from "../src/data/notes";
import { UPDATED } from "../src/data/updated";

/** /about for about.astro, /work for work/index.astro, / for index.astro; the 404 has no address. */
const pagePaths = (): string[] =>
  readdirSync(new URL("../src/pages", import.meta.url), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".astro") && file !== "404.astro")
    .map((file) => `/${file.slice(0, -".astro".length)}`.replace(/\/?index$/, "") || "/");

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

  test("never dates a note before it was published", () => {
    for (const note of PUBLISHED_NOTES) {
      expect(UPDATED[`/notes/${note.slug}`] >= note.published, note.slug).toBe(true);
    }
  });
});
