// The site in Markdown, for agents: served as /llms.txt and as /index.md, the Markdown twin of the cover.
// Links are built from the `site` setting, so a new domain changes one line in astro.config.mjs.
import { AVAILABILITY, EMAIL, SITE_NAME } from "./site";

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

- To check whether Pierre fits an internship or a software engineering role: ${link("about and résumé", "/about")}.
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
- ${link("RSS", "/rss.xml")}: the notes as they are published.
- ${link("Sitemap", "/sitemap-index.xml")}: every page.
`;
}
