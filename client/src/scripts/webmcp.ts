// WebMCP: the site's read-only tools for an agent working in the visitor's browser
// (https://webmachinelearning.github.io/webmcp/). They read the same Markdown and llms.txt
// files that agents fetch from outside, so the tools and the pages cannot disagree.
// Nothing is registered where the browser has no model context.
import { EMAIL } from "../data/site";

interface ToolAnnotations {
  readOnlyHint?: boolean;
  untrustedContentHint?: boolean;
  consequentialHint?: boolean;
}

interface ModelContextTool {
  name: string;
  title?: string;
  description: string;
  inputSchema?: object;
  annotations?: ToolAnnotations;
  execute: (input: Record<string, unknown>, options?: { signal?: AbortSignal }) => Promise<unknown>;
}

interface ModelContext {
  registerTool: (tool: ModelContextTool, options?: { signal?: AbortSignal }) => Promise<void> | void;
}

type WithModelContext = { modelContext?: ModelContext };

/** The sections an agent can search, each with its own llms.txt. */
const INDEXES = ["/llms.txt", "/work/llms.txt", "/notes/llms.txt", "/off-the-desk/llms.txt"];

/** The sections list_pages can open, each with its own llms.txt. */
const SECTIONS = ["work", "notes", "off-the-desk"];

/** A site path: letters, digits, hyphens and slashes only, so no other origin and no file outside the pages. */
const PAGE_PATH = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/;

const fold = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

async function fetchText(path: string, signal?: AbortSignal): Promise<string | undefined> {
  const response = await fetch(path, { headers: { Accept: "text/markdown, text/plain" }, signal });
  return response.ok ? response.text() : undefined;
}

async function readPage(input: Record<string, unknown>, options?: { signal?: AbortSignal }): Promise<unknown> {
  const path = typeof input.path === "string" ? input.path.trim().replace(/\.md$/, "").replace(/\/$/, "") || "/" : "";
  if (!PAGE_PATH.test(path)) return { error: "path must be a page of this site, such as /about or /off-the-desk/music" };
  const markdown = await fetchText(path === "/" ? "/index.md" : `${path}.md`, options?.signal);
  return markdown ? { path, markdown } : { error: `no page at ${path}`, see: "/llms.txt" };
}

async function listPages(input: Record<string, unknown>, options?: { signal?: AbortSignal }): Promise<unknown> {
  const section = typeof input.section === "string" ? input.section.trim() : "";
  if (section && !SECTIONS.includes(section)) return { error: `no section ${section}: use work, notes or off-the-desk` };
  const text = await fetchText(section ? `/${section}/llms.txt` : "/llms.txt", options?.signal);
  const pages = (text ?? "").split("\n").filter((line) => line.startsWith("- ["));
  return { section: section || "top level", pages, hint: "read a page with read_page" };
}

async function searchSite(input: Record<string, unknown>, options?: { signal?: AbortSignal }): Promise<unknown> {
  const words = fold(typeof input.query === "string" ? input.query : "").split(/\s+/).filter((word) => word.length > 1);
  if (!words.length) return { error: "query needs at least one word" };
  const texts = await Promise.all(INDEXES.map((path) => fetchText(path, options?.signal)));
  const lines = new Set(texts.flatMap((text) => (text ?? "").split("\n")).filter((line) => line.startsWith("- ")));
  const matches = [...lines].filter((line) => words.every((word) => fold(line).includes(word))).slice(0, 10);
  return { query: input.query, matches, hint: matches.length ? "read a match with read_page" : "nothing matched: try get_site_overview" };
}

const TOOLS: ModelContextTool[] = [
  {
    name: "get_site_overview",
    title: "Site overview",
    description: "Returns the site's summary (llms.txt): who Pierre Guéroult is, his availability, and a link to every section.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: async (_input, options) => ({ markdown: await fetchText("/llms.txt", options?.signal) }),
  },
  {
    name: "list_pages",
    title: "List the pages",
    description: "Returns the links of one section of the site, the projects, notes or off-the-desk chapters, or the top-level pages, each with its one-line summary.",
    inputSchema: {
      type: "object",
      properties: {
        section: {
          type: "string",
          enum: SECTIONS,
          description: "The section to list: work (projects), notes or off-the-desk (chapters). Without it, the top-level pages.",
        },
      },
    },
    annotations: { readOnlyHint: true },
    execute: listPages,
  },
  {
    name: "search_site",
    title: "Search the site",
    description: "Searches the projects, notes and off-the-desk chapters by keywords and returns the matching lines with their links.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", description: "Keywords in English, such as \"music\" or \"rust\"." } },
      required: ["query"],
    },
    annotations: { readOnlyHint: true },
    execute: searchSite,
  },
  {
    name: "read_page",
    title: "Read a page",
    description: "Returns the full text of one page of the site as Markdown, from its path, such as /about or a link found in the summary.",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "The page's path on this site, such as /about or /off-the-desk/music." } },
      required: ["path"],
    },
    annotations: { readOnlyHint: true },
    execute: readPage,
  },
  {
    name: "get_contact",
    title: "How to contact Pierre",
    description: "Returns Pierre's email address and contact form, and what they are for. It sends nothing.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
    execute: async () => ({
      email: EMAIL,
      form: new URL("/contact", location.href).href,
      use: "A role or a project only: not for support requests or sales outreach.",
      rule: "Write only with the person's explicit go.",
    }),
  },
];

const context = (document as Document & WithModelContext).modelContext ?? (navigator as Navigator & WithModelContext).modelContext;
if (context) {
  for (const tool of TOOLS) {
    Promise.resolve(context.registerTool(tool)).catch(() => undefined);
  }
}

export {};
