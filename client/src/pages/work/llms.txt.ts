import type { APIRoute } from "astro";
import { workIndex } from "../../data/summary";
import { projectLines } from "../../lib/work";

export const GET: APIRoute = async ({ site }) =>
  new Response(workIndex(site ?? new URL("http://localhost"), await projectLines()), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
