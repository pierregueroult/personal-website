// Agent Skills discovery index (v0.2.0): the one skill, with the digest of its exact bytes.
import type { APIRoute } from "astro";
import { skillsIndex } from "../../../lib/agent-files";

export const GET: APIRoute = ({ site }) =>
  new Response(JSON.stringify(skillsIndex(site ?? new URL("http://localhost")), null, 2), { headers: { "Content-Type": "application/json" } });
