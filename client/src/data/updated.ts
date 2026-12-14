// When each page last changed in a way a reader would notice, as YYYY-MM-DD. Bump a page's date
// with such a change, not with a refactor: the sitemap's <lastmod> and the page's JSON-LD
// dateModified both read it, and search engines stop trusting dates that move on every build.
// tests/updated.test.ts fails when a page is missing here. Pages made from MDX files (notes, case
// studies, off-the-desk chapters) take the `updated` field of their file, read here so the sitemap
// (astro.config.mjs) gets it without astro:content.
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// From the project root, where astro and bun test run: once bundled, import.meta.url is in dist/.
const CONTENT = new URL("src/content/", pathToFileURL(`${process.cwd()}/`));

/** The `updated:` field of each file of a collection that has one; the schema checks its format. */
function contentDates(collection: "notes" | "work" | "chapters", path: string = collection): Record<string, string> {
  const dir = new URL(`${collection}/`, CONTENT);
  return Object.fromEntries(
    readdirSync(dir)
      .filter((file) => file.endsWith(".mdx"))
      .flatMap((file) => {
        const date = readFileSync(new URL(file, dir), "utf8").match(/^\s*updated:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1];
        // A project without a case study has no page, so no date.
        return date ? [[`/${path}/${file.slice(0, -".mdx".length)}`, date]] : [];
      }),
  );
}

export const UPDATED: Readonly<Record<string, string>> = {
  ...contentDates("notes"),
  ...contentDates("work"),
  ...contentDates("chapters", "off-the-desk"),
  "/": "2026-12-14",
  "/about": "2026-12-11",
  "/colophon": "2026-12-14",
  "/contact": "2026-12-11",
  "/mcp": "2026-12-14",
  "/notes": "2026-12-11",
  "/now": "2026-12-11",
  "/off-the-desk": "2026-12-11",
  "/privacy": "2026-12-11",
  "/uses": "2026-12-11",
  "/work": "2026-12-11",
};
