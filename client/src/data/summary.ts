// The site in Markdown, for agents: served as /llms.txt and as /index.md, the Markdown twin of the cover.
// Links are built from the `site` setting, so a new domain changes one line in astro.config.mjs.
import { AVAILABILITY, EMAIL, REPO, SITE_NAME } from "./site";

/** A project's line in the Work list. */
export interface ProjectLine { name: string; status: string; line: string; href?: string }

/** An off-the-desk chapter's line. */
export interface ChapterLine { title: string; href: string; line: string }

export function siteSummary(site: URL, projects: ProjectLine[], chapters: ChapterLine[] = []): string {
  const link = (label: string, path: string): string => `[${label}](${new URL(path, site).href})`;
  const work = projects.length
    ? `${projects.map((p) => `- ${p.href ? link(p.name, p.href) : p.name}${p.status === "live" ? "" : ` (${p.status})`}: ${p.line}`).join("\n")}\n\nAll projects: ${link("work", "/work")}.`
    : "No project is filed yet: the case studies are being written.";
  return `# ${SITE_NAME}

> Artificial intelligence and software engineer, based in Paris, France. ${AVAILABILITY}.

## When to use this site

- To check whether Pierre fits an internship or a software engineering role: ${link("about and résumé", "/about")}. Résumé as PDF: ${link("English", "/cv/pierre-gueroult-cv-en.pdf")}, ${link("French", "/cv/pierre-gueroult-cv-fr.pdf")}.
- To read how Pierre reasons about a system: ${link("notes", "/notes")}, once the first ones are published.
- To reach Pierre about a role or a project: ${link("contact", "/contact")}. Not for support requests or sales outreach.

## Work

${work}

## How I work with agents

Spec, plan, run, review, ship. Agents write boilerplate and first drafts. Data models, money, auth and the decision to merge stay with me.

${chapters.length ? `## Off the desk

What Pierre does away from the keyboard, one chapter each, all in ${link("off the desk", "/off-the-desk")}:

${chapters.map((chapter) => `- ${link(chapter.title, chapter.href)}: ${chapter.line}`).join("\n")}

` : ""}## Contact

${EMAIL}, or the request form at ${link("contact", "/contact")}.

## More

- ${link("Now", "/now")}: what Pierre is focused on this month.
- ${link("Uses", "/uses")}: the desk, the tools and the agent setup.
- ${link("Colophon", "/colophon")}: how the site is made.
- ${link("Privacy", "/privacy")}: no cookies, no analytics, and what happens to an email.
- Every page has a Markdown version: add \`.md\` to its address, for example ${link("about.md", "/about.md")}, or ask for \`text/markdown\`.
- ${link("MCP server", "/mcp")}: three read-only tools to browse, search and read this site, over Streamable HTTP at ${new URL("/mcp", site).href}.
- ${link("Authentication", "/auth.md")}: none needed, everything here is public and read-only.
- One index per section: ${link("work/llms.txt", "/work/llms.txt")}, ${link("notes/llms.txt", "/notes/llms.txt")} and ${link("off-the-desk/llms.txt", "/off-the-desk/llms.txt")}.
- ${link("RSS", "/rss.xml")}: the notes as they are published.
- ${link("Sitemap", "/sitemap-index.xml")}: every page.
- [Source](${REPO}): the site's code, public, with the AGENTS.md that coding agents follow.
`;
}

/** A note's line in the notes index for agents. */
export interface NoteLine { title: string; href: string; line: string; published: string }

/** One section's own llms.txt: its title, what it holds, then one line per entry. */
function sectionIndex(site: URL, title: string, intro: string, lines: string[], empty: string): string {
  return `# ${title}, ${SITE_NAME}

> ${intro}

${lines.length ? lines.join("\n") : empty}

Whole site: [llms.txt](${new URL("/llms.txt", site).href}). Every page also reads as Markdown: add \`.md\` to its address.
`;
}

export function workIndex(site: URL, projects: ProjectLine[]): string {
  const link = (p: ProjectLine): string => (p.href ? `[${p.name}](${new URL(p.href, site).href})` : p.name);
  return sectionIndex(site, "Work", "Pierre's projects, one line each, with the case study when one is written.",
    projects.map((p) => `- ${link(p)}${p.status === "live" ? "" : ` (${p.status})`}: ${p.line}`),
    "No project is filed yet: the case studies are being written.");
}

export function notesIndex(site: URL, notes: NoteLine[]): string {
  return sectionIndex(site, "Notes", "Technical notes, one lesson each, newest first.",
    notes.map((n) => `- [${n.title}](${new URL(n.href, site).href}), ${n.published}: ${n.line}`),
    "No note is published yet: the first ones are being written.");
}

export function chaptersIndex(site: URL, chapters: ChapterLine[]): string {
  return sectionIndex(site, "Off the desk", "What Pierre does away from the keyboard, each hobby measured like a system.",
    chapters.map((c) => `- [${c.title}](${new URL(c.href, site).href}): ${c.line}`),
    "No chapter is published yet.");
}
