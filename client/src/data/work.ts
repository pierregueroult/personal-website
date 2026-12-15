// Work: one MDX file per project in src/content/work, a drawer of the plan chest each.
// The constants live here, outside astro:content, so tests and the collection schema share them.

/** The technologies the plan chest filters by, in button order. */
export const WORK_TAGS = ["rust", "go", "typescript", "postgres", "java"] as const;

/** Where a project stands, with the label its drawer shows. */
export const WORK_STATUS = { live: "in production", released: "released", retired: "retired", archived: "archived" } as const;
export type WorkStatus = keyof typeof WORK_STATUS;
