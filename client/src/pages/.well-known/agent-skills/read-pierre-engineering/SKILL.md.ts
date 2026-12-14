// The skill the index above lists: how an agent should read this site.
import type { APIRoute } from "astro";
import { skillMarkdown } from "../../../../lib/agent-files";

export const GET: APIRoute = ({ site }) =>
  new Response(skillMarkdown(site ?? new URL("http://localhost")), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
