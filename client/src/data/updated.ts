// When each page last changed in a way a reader would notice, as YYYY-MM-DD. Bump a page's date
// with such a change, not with a refactor: the sitemap's <lastmod> and the page's JSON-LD
// dateModified both read it, and search engines stop trusting dates that move on every build.
// tests/updated.test.ts fails when a page is missing here.
export const UPDATED: Readonly<Record<string, string>> = {
  "/": "2026-12-11",
  "/about": "2026-12-11",
  "/colophon": "2026-12-11",
  "/contact": "2026-12-11",
  "/notes": "2026-12-11",
  "/notes/idempotency-keys": "2026-11-18",
  "/now": "2026-12-11",
  "/off-the-desk": "2026-12-11",
  "/off-the-desk/driving": "2026-12-11",
  "/off-the-desk/running": "2026-12-11",
  "/off-the-desk/strength": "2026-12-11",
  "/privacy": "2026-12-11",
  "/uses": "2026-12-11",
  "/work": "2026-12-11",
  "/work/f0rge": "2026-12-11",
};
