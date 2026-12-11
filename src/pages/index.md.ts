import type { APIRoute } from "astro";
import { siteSummary } from "../data/summary";

export const GET: APIRoute = ({ site }) =>
  new Response(siteSummary(site ?? new URL("http://localhost")), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
