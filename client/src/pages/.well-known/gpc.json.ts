// Global Privacy Control: this site honours the signal. It has nothing to sell or share
// (no cookies, no analytics, no third party, see /privacy), so honouring it costs nothing.
import type { APIRoute } from "astro";
import { UPDATED } from "../../data/updated";

export const GET: APIRoute = () =>
  new Response(JSON.stringify({ gpc: true, lastUpdate: UPDATED["/privacy"] }), {
    headers: { "Content-Type": "application/json" },
  });
