// Agentic Resource Discovery catalog: what this site offers agents (src/lib/agent-files.ts).
import type { APIRoute } from "astro";
import { catalog } from "../../lib/agent-files";

export const GET: APIRoute = ({ site }) =>
  new Response(JSON.stringify(catalog(site ?? new URL("http://localhost"), true), null, 2), { headers: { "Content-Type": "application/json" } });
