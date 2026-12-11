import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { caseStudySlugs, projectSlugs } from "./content-files";

describe("work", () => {
  // The palette is a browser script and cannot read the collection: a new project is added by hand.
  test("every project is in the ⌘K palette, at its case study when it has one", () => {
    const palette = readFileSync(new URL("../src/scripts/palette.ts", import.meta.url), "utf8");
    const studies = new Set(caseStudySlugs());
    for (const slug of projectSlugs()) {
      expect(palette, slug).toContain(`href: "${studies.has(slug) ? `work/${slug}` : `work#${slug}`}"`);
    }
  });
});
