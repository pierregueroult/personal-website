// The same catalog at the AI Catalog Standard's own path, without the ARD trust field.
import type { APIRoute } from "astro";
import { catalog } from "../../lib/agent-files";

export const GET: APIRoute = ({ site }) =>
  new Response(JSON.stringify(catalog(site ?? new URL("http://localhost"), false), null, 2), { headers: { "Content-Type": "application/json" } });
