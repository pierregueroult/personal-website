import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const url = (path: string): string => new URL(path, site ?? "http://localhost").href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${url("/sitemap-index.xml")}\nschemamap: ${url("/schemamap.xml")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
