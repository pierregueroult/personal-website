import { readdirSync, readFileSync } from "node:fs";

const files = (collection: string): string[] =>
  readdirSync(new URL(`../src/content/${collection}`, import.meta.url))
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => file.slice(0, -".mdx".length));

export const read = (collection: string, slug: string): string =>
  readFileSync(new URL(`../src/content/${collection}/${slug}.mdx`, import.meta.url), "utf8");

/** The slug of every published note: one MDX file each in src/content/notes. */
export const noteSlugs = (): string[] => files("notes");

/** Every project, a drawer each in src/content/work. */
export const projectSlugs = (): string[] => files("work");

/** Every off-the-desk chapter, one MDX file each in src/content/chapters. */
export const chapterSlugs = (): string[] => files("chapters");

/** The projects with a case study page: `caseStudy:` in their frontmatter. */
export const caseStudySlugs = (): string[] => projectSlugs().filter((slug) => /^caseStudy:/m.test(read("work", slug)));
