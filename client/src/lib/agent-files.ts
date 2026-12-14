// The files agents look for before they read a page: a catalog of what the site offers
// (/.well-known/ard.json), one Agent Skill on how to read it, and a feed of its structured data.
// Each is built from the same facts as the pages, so none of them can drift from the site.
import { createHash } from "node:crypto";
import { EMAIL, REPO, SITE_NAME } from "../data/site";
import { author, person, website, websiteId, type Node } from "./schema";
import { chapters } from "./chapters";
import { projects, hasCaseStudy } from "./work";
import { publishedNotes } from "./notes";

const SKILL_NAME = "read-pierre-engineering";
export const SKILL_PATH = `/.well-known/agent-skills/${SKILL_NAME}/SKILL.md`;
const SKILL_DESCRIPTION =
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

const sha256 = (text: string): string => `sha256:${createHash("sha256").update(text, "utf8").digest("hex")}`;

/** Agent Skills discovery index, v0.2.0. */
export function skillsIndex(site: URL): Node {
  return {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [
      {
        name: SKILL_NAME,
        type: "skill-md",
        description: SKILL_DESCRIPTION,
        url: new URL(SKILL_PATH, site).href,
        digest: sha256(skillMarkdown(site)),
      },
    ],
  };
}

interface Entry { name: string; kind?: string; displayName: string; type: string; path: string; description: string; tags: string[] }

const ENTRIES: Entry[] = [
  { name: "site", displayName: SITE_NAME, type: "text/html", path: "/", description: "Pierre Guéroult's portfolio, notes and résumé.", tags: ["website", "portfolio"] },
  { name: "llms", displayName: "llms.txt", type: "text/markdown", path: "/llms.txt", description: "The site summarised for agents, with a link to every section.", tags: ["llms.txt", "docs"] },
  { name: SKILL_NAME, kind: "skill", displayName: "Read pierre.engineering", type: "text/markdown", path: SKILL_PATH, description: SKILL_DESCRIPTION, tags: ["agent-skill"] },
  { name: "schema", kind: "feed", displayName: "Structured data feed", type: "application/jsonl", path: "/schema/feed.jsonl", description: "The site's schema.org objects, one per line.", tags: ["schema.org", "structured-data"] },
  { name: "mcp", kind: "server", displayName: "MCP server", type: "application/json", path: "/mcp/server-card", description: "The server card of the site's MCP server: four read-only tools over Streamable HTTP at /mcp.", tags: ["mcp", "server-card"] },
  { name: "notes", kind: "feed", displayName: "Notes feed", type: "application/rss+xml", path: "/rss.xml", description: "Technical notes as they are published.", tags: ["rss", "notes"] },
];

/** The catalog, in the ARD shape (/.well-known/ard.json) or the AI Catalog one (no trustManifest). */
export function catalog(site: URL, withTrust: boolean): Node {
  const identity = new URL("/", site).origin;
  return {
    specVersion: "0.9",
    host: { displayName: SITE_NAME, documentationUrl: new URL("/llms.txt", site).href },
    entries: ENTRIES.map((entry) => ({
      identifier: ["urn:air", site.hostname, entry.name, entry.kind].filter(Boolean).join(":"),
      displayName: entry.displayName,
      type: entry.type,
      url: new URL(entry.path, site).href,
      description: entry.description,
      tags: entry.tags,
      ...(withTrust && { trustManifest: { identity, identityType: "https" } }),
    })),
  };
}

/** Schema feed: the person, the site, then every page with its own subject, one JSON object per line. */
export async function schemaFeed(site: URL): Promise<string> {
  const page = (path: string, name: string, description: string, type = "WebPage"): Node => ({
    "@type": type,
    "@id": `${new URL(path, site).href}#page`,
    name,
    url: new URL(path, site).href,
    description,
    isPartOf: { "@id": websiteId(site) },
    author: author(site),
  });
  const nodes: Node[] = [
    person(site),
    website(site),
    ...(await chapters()).map((chapter) => page(`/off-the-desk/${chapter.id}`, chapter.data.title, chapter.data.summary)),
    ...(await projects()).filter(hasCaseStudy).map((project) => page(`/work/${project.id}`, project.data.name, project.data.llms)),
    ...(await publishedNotes()).map((note) => page(`/notes/${note.id}`, note.data.title, note.data.description, "TechArticle")),
  ];
  return nodes.map((node) => JSON.stringify({ "@context": "https://schema.org", ...node })).join("\n") + "\n";
}

/** Schema Map (NLWeb Schema Feeds): where the feeds are, named in robots.txt. */
export function schemaMap(site: URL): string {
  const feed = (path: string, type: string): string =>
    `  <url>\n    <loc>${new URL(path, site).href}</loc>\n    <sf:contentType>${type}</sf:contentType>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:sf="http://schema.org/schemas/schemafeed/0.1">
${feed("/schema/feed.jsonl", "structuredData/schema.org")}
${feed("/rss.xml", "structuredData/rss")}
</urlset>
`;
}
