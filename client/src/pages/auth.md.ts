// /auth.md: how an agent gets credentials here. It needs none, and the page says so plainly
// rather than leaving an agent to probe for an authorization server that does not exist.
import type { APIRoute } from "astro";

export const GET: APIRoute = ({ site }) => {
  const url = (path: string): string => new URL(path, site ?? new URL("http://localhost")).href;
  const markdown = `# Authentication

pierre.engineering needs no credentials. Everything an agent can do here is public and read-only, so there is nothing to register, claim or exchange, and no API key or token exists.

## What works without a token

- Pages: any page as Markdown, at its address plus \`.md\` (${url("/about.md")}) or with \`Accept: text/markdown\`.
- MCP server: ${url("/mcp")}, Streamable HTTP, with no authorization header and no session. Its card is at ${url("/mcp/server-card")}.
- WebMCP: the same tools, registered in the pages for an agent working in a visitor's browser.
- Indexes: ${url("/llms.txt")} and one per section.

No endpoint answers 401 or asks for a token. A request that sends an \`Authorization\` header is answered like any other.

## Actions with an effect

There are none on the site. Writing to Pierre happens outside it, by email or through the form at ${url("/contact")}, and only with the user's explicit go.
`;
  return new Response(markdown, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
