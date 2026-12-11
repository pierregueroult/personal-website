// The exploration chapter's maps as images: the base the page puts the pins and the lettering
// over, and the locator of France.
import type { APIRoute, GetStaticPaths } from "astro";
import { insetSvg, mapSvg } from "../../lib/exploration-map";

export const getStaticPaths = (() => [{ params: { map: "exploration" } }, { params: { map: "exploration-inset" } }]) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  new Response(params.map === "exploration-inset" ? insetSvg() : mapSvg(), { headers: { "Content-Type": "image/svg+xml" } });
