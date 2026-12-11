import type { APIRoute } from "astro";

// Every page under src/pages except the 404, as its clean URL.
const pages = Object.keys(import.meta.glob("./**/*.astro"))
  .filter((file) => !file.endsWith("/404.astro"))
  .map((file) => file.replace(/^\.\//, "/").replace(/(\/index)?\.astro$/, "") || "/")
  .sort();

export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL("http://localhost");
  const urls = pages.map((path) => `  <url><loc>${new URL(path, base).href}</loc></url>`).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
