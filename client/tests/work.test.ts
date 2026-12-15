import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { WORK_STATUS } from "../src/data/work";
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

  test("every status has a legend entry and an icon rule", () => {
    const index = readFileSync(new URL("../src/pages/work/index.astro", import.meta.url), "utf8");
    const css = ["global.css", "pages/work-index.css"].map((file) => readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8")).join("\n");
    for (const status of Object.keys(WORK_STATUS)) {
      expect(index, status).toContain(`status--${status}"`);
      expect(css, status).toContain(`.status--${status} .status__icon`);
    }
  });
});
