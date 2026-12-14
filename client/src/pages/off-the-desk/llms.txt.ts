import type { APIRoute } from "astro";
import { chaptersIndex } from "../../data/summary";
import { chapterLines } from "../../lib/chapters";

export const GET: APIRoute = async ({ site }) =>
  new Response(chaptersIndex(site ?? new URL("http://localhost"), await chapterLines()), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
