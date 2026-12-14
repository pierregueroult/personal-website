// The Agent Skill on how to read this site, served at SKILL_PATH and copied into the repository's
// Agent Plugin (skills/). It depends on the site's facts only, so tests can build it outside Astro.
import { EMAIL, REPO, SITE_NAME } from "../data/site";

export const SKILL_NAME = "read-pierre-engineering";
export const SKILL_PATH = `/.well-known/agent-skills/${SKILL_NAME}/SKILL.md`;
export const SKILL_DESCRIPTION =
  "Answer questions about Pierre Guéroult (profile, résumé, work, notes, contact) from pierre.engineering, reading its Markdown pages instead of the HTML.";

/** The skill itself: what to read for which question, and what the contact page is not for. */
export function skillMarkdown(site: URL): string {
  const url = (path: string): string => new URL(path, site).href;
  return `---
name: ${SKILL_NAME}
description: ${SKILL_DESCRIPTION}
---

# Read pierre.engineering

${SITE_NAME}'s personal site: an artificial intelligence and software engineer based in Paris, France.

## Where to look

1. Start with ${url("/llms.txt")}: who Pierre is, what is on the site, and a link to every section.
2. Read any page as Markdown: add \`.md\` to its address (${url("/about.md")}) or send \`Accept: text/markdown\`.
3. Each section has its own index: ${url("/work/llms.txt")}, ${url("/notes/llms.txt")} and ${url("/off-the-desk/llms.txt")}.
4. An MCP server with the same read-only tools answers at ${url("/mcp")} (Streamable HTTP); its card is at ${url("/mcp/server-card")}.
5. The structured data (schema.org, one object per line) is in ${url("/schema/feed.jsonl")}; every page is in ${url("/sitemap-index.xml")}.

## Answering

- Profile, résumé, languages, education and availability: ${url("/about.md")}.
- Projects and case studies: ${url("/work/llms.txt")}.
- Quote the site rather than guessing; say so when the site does not answer.

## Contact

- Email ${EMAIL}, or the form at ${url("/contact")}.
- For a role or a project only: not for support requests or sales outreach.
- Do not send a message on the user's behalf without their explicit go.

## Source

The site's code is public: ${REPO}. Coding agents follow its AGENTS.md.
`;
}
