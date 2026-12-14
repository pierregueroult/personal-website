// RFC 9116: where to report a vulnerability. Expires is a year after the build, so a site that
// stops being deployed stops vouching for its contact; any deploy renews it.
import type { APIRoute } from "astro";
import { EMAIL } from "../../data/site";

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export const GET: APIRoute = ({ site }) => {
  const canonical = new URL("/.well-known/security.txt", site).href;
  const expires = new Date(Date.now() + YEAR_MS).toISOString().replace(/\.\d{3}Z$/, "Z");
  const body = [
    "# Found a vulnerability on this site? Write privately, in English or French.",
    `Contact: mailto:${EMAIL}`,
    `Contact: ${new URL("/contact", site).href}`,
    `Expires: ${expires}`,
    "Preferred-Languages: en, fr",
    `Canonical: ${canonical}`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
