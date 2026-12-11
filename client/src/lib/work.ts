// Projects as the pages read them, at build time only (astro:content is not available in the browser).
import { getCollection, type CollectionEntry } from "astro:content";
import type { ProjectLine } from "../data/summary";

export type Project = CollectionEntry<"work">;

/** Every project, in drawer order (A-01 first). */
export async function projects(): Promise<Project[]> {
  return (await getCollection("work")).sort((a, b) => a.data.ref.localeCompare(b.data.ref));
}

/** A case study needs both its frontmatter and a body; one without the other is a mistake. */
export function hasCaseStudy(project: Project): boolean {
  const written = Boolean(project.body?.trim());
  if (written !== Boolean(project.data.caseStudy)) {
    throw new Error(`src/content/work/${project.id}.mdx: a case study needs both caseStudy in the frontmatter and a body`);
  }
  return written;
}

/** The project's own page, or its drawer in the plan chest. */
export const projectHref = (project: Project): string => (hasCaseStudy(project) ? `/work/${project.id}` : `/work#${project.id}`);

/** The Work list of llms.txt and index.md. */
export async function projectLines(): Promise<ProjectLine[]> {
  return (await projects()).map((project) => ({
    name: project.data.name,
    status: project.data.status,
    line: project.data.llms,
    ...(hasCaseStudy(project) && { href: `/work/${project.id}` }),
  }));
}
