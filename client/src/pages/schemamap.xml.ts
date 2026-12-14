// Schema Map: where the structured-data feeds are, named by the schemamap line of robots.txt.
import type { APIRoute } from "astro";
import { schemaMap } from "../lib/agent-files";

export const GET: APIRoute = ({ site }) =>
  new Response(schemaMap(site ?? new URL("http://localhost")), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
