import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { chapterSlugs } from "./content-files";

describe("off the desk", () => {
  // The palette is a browser script and cannot read the collection: a new chapter is added by hand.
  test("every chapter is in the ⌘K palette", () => {
    const palette = readFileSync(new URL("../src/scripts/palette.ts", import.meta.url), "utf8");
    for (const slug of chapterSlugs()) expect(palette, slug).toContain(`href: "off-the-desk/${slug}"`);
  });

  test("every chapter has its detail drawing for the hub card", () => {
    for (const slug of chapterSlugs()) {
      expect(existsSync(new URL(`../src/components/chapter/cards/${slug}.astro`, import.meta.url)), slug).toBe(true);
    }
  });
});
