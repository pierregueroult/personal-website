import type { APIRoute } from "astro";
import { siteSummary } from "../data/summary";
import { projectLines } from "../lib/work";
import { chapterLines } from "../lib/chapters";

export const GET: APIRoute = async ({ site }) =>
  new Response(siteSummary(site ?? new URL("http://localhost"), await projectLines(), await chapterLines()), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
