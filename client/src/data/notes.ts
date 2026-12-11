// Notes. Published notes are MDX files in src/content/notes, and everything else (the page, the
// index, the feed, the palette, the sitemap) reads them from there. The notes listed below are
// still drafts: the index shows them, but they have no page and stay out of the feed.

export const NOTE_TAGS = ["agents", "postgres", "rust", "ci", "apis", "ops"] as const;
export type NoteTag = (typeof NOTE_TAGS)[number];

/** The thumbnails the notes index can draw on hover. */
export const PREVIEWS = ["state", "bars", "queue", "graph", "seq"] as const;
export type Preview = (typeof PREVIEWS)[number];

/** One line of the notes index, published or not. */
export interface NoteListing {
  slug: string;
  title: string;
  published: string;
  tags: NoteTag[];
  minutes: number;
  preview: Preview;
  /** Present once the note has a page. */
  href?: string;
  /** "part 2 of 3" */
  series?: string;
}

export const DRAFTS: NoteListing[] = [
  { slug: "reviewing-agent-diffs", title: "Reviewing 40 agent diffs a day without going numb", published: "2026-10-02", tags: ["agents"], minutes: 12, preview: "bars", series: "part 3 of 3" },
  { slug: "postgres-queue", title: "Postgres is a fine queue until it isn't", published: "2026-08-21", tags: ["postgres"], minutes: 7, preview: "queue" },
  { slug: "cache-hits", title: "What 91 % cache hits actually took", published: "2026-06-11", tags: ["rust", "ci"], minutes: 15, preview: "graph" },
  { slug: "spec-first", title: "Write the spec, then let the agent argue with it", published: "2026-03-30", tags: ["agents"], minutes: 6, preview: "seq", series: "part 2 of 3" },
  { slug: "worktrees", title: "One worktree per agent, and why the merge is mine", published: "2026-01-14", tags: ["agents", "ci"], minutes: 8, preview: "graph", series: "part 1 of 3" },
  { slug: "skip-locked", title: "SKIP LOCKED, explained with a parking lot", published: "2025-11-05", tags: ["postgres"], minutes: 10, preview: "queue" },
  { slug: "retry-budgets", title: "Retry budgets beat exponential backoff alone", published: "2025-08-19", tags: ["apis", "ops"], minutes: 7, preview: "bars" },
  { slug: "rust-compile-times", title: "Where our Rust compile time actually went", published: "2025-05-02", tags: ["rust", "ci"], minutes: 11, preview: "bars" },
  { slug: "webhook-signatures", title: "Signing webhooks without leaking a shared secret", published: "2025-02-10", tags: ["apis"], minutes: 8, preview: "seq" },
  { slug: "ledger-invariants", title: "Three invariants every ledger table needs", published: "2024-10-28", tags: ["postgres"], minutes: 9, preview: "state" },
  { slug: "oncall-first-week", title: "My first on-call week, minute by minute", published: "2024-06-03", tags: ["ops"], minutes: 5, preview: "bars" },
  { slug: "nix-shell", title: "A Nix shell for the whole team in 40 lines", published: "2024-02-20", tags: ["ci"], minutes: 4, preview: "graph" },
];

/** Newest first; a published note and a draft on the same day keep the published one first. */
export function sortNotes(notes: NoteListing[]): NoteListing[] {
  return [...notes].sort((a, b) => b.published.localeCompare(a.published) || Number(Boolean(b.href)) - Number(Boolean(a.href)));
}
