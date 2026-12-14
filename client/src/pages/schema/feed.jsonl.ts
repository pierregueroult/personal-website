// Schema feed: the site's structured data as JSON Lines, listed in /schemamap.xml.
import type { APIRoute } from "astro";
import { schemaFeed } from "../../lib/agent-files";

export const GET: APIRoute = async ({ site }) =>
  new Response(await schemaFeed(site ?? new URL("http://localhost")), { headers: { "Content-Type": "application/jsonl; charset=utf-8" } });
