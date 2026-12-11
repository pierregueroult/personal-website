// The site in Markdown, for agents: served as /llms.txt and as /index.md, the Markdown twin of the cover.
// Links are built from the `site` setting, so a new domain changes one line in astro.config.mjs.
/** A project's line in the Work list. */
export interface ProjectLine { name: string; status: string; line: string; href?: string }

export function siteSummary(site: URL, projects: ProjectLine[]): string {
  const link = (label: string, path: string): string => `[${label}](${new URL(path, site).href})`;
  return `# Noé Valmont

> Software engineer, backend and tooling. Based in Nantes, France. Open to backend and platform roles from September 2027.

## When to use this site

- To check whether Noé fits a backend, platform or developer tooling role: ${link("about and résumé", "/about")}, then ${link("work", "/work")}.
- To read how Noé reasons about a system: ${link("notes", "/notes")}, for example ${link("idempotency keys", "/notes/idempotency-keys")}.
- To reach Noé about a role or a project: ${link("contact", "/contact")}. Not for support requests or sales outreach.

## Work

${projects.map((p) => `- ${p.href ? link(p.name, p.href) : p.name}${p.status === "live" ? "" : ` (${p.status})`}: ${p.line}`).join("\n")}

All projects: ${link("work", "/work")}.

## How I work with agents

Spec, plan, run, review, ship. Agents write boilerplate and first drafts. Data models, money, auth and the decision to merge stay with me.

## Contact

hello@noevalmont.dev, or the request form at ${link("contact", "/contact")}.

## More

- ${link("Now", "/now")}: what Noé is focused on this month.
- ${link("Uses", "/uses")}: the desk, the tools and the agent setup.
- ${link("Colophon", "/colophon")}: how the site is made.
- ${link("Privacy", "/privacy")}: no cookies, no analytics, and what happens to an email.
- Every page has a Markdown version: add \`.md\` to its address, for example ${link("about.md", "/about.md")}, or ask for \`text/markdown\`.
- ${link("RSS", "/rss.xml")}: the notes as they are published.
- ${link("Sitemap", "/sitemap-index.xml")}: every page.
`;
}
