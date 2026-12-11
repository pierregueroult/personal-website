import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { DRAFTS, sortNotes } from "../src/data/notes";
import { noteSlugs } from "./content-files";

describe("notes", () => {
  // The palette is a browser script and cannot read the collection: a new note is added by hand.
  test("every published note is in the ⌘K palette", () => {
    const palette = readFileSync(new URL("../src/scripts/palette.ts", import.meta.url), "utf8");
    for (const slug of noteSlugs()) expect(palette, slug).toContain(`href: "notes/${slug}"`);
  });

  test("a draft never shares a slug with a published note", () => {
    const published = new Set(noteSlugs());
    for (const draft of DRAFTS) expect(published.has(draft.slug), draft.slug).toBe(false);
  });

  test("lists newest first, a published note before a draft of the same day", () => {
    const listed = sortNotes([
      { slug: "a", title: "a", published: "2025-01-01", tags: ["ci"], minutes: 1, preview: "bars" },
      { slug: "b", title: "b", published: "2026-01-01", tags: ["ci"], minutes: 1, preview: "bars" },
      { slug: "c", title: "c", published: "2026-01-01", tags: ["ci"], minutes: 1, preview: "bars", href: "/notes/c" },
    ]);
    expect(listed.map((note) => note.slug)).toEqual(["c", "b", "a"]);
  });
});
