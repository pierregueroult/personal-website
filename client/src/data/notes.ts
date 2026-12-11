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

/** The demo drafts are in templates/data/notes.ts. */
export const DRAFTS: NoteListing[] = [];

/** Newest first; a published note and a draft on the same day keep the published one first. */
export function sortNotes(notes: NoteListing[]): NoteListing[] {
  return [...notes].sort((a, b) => b.published.localeCompare(a.published) || Number(Boolean(b.href)) - Number(Boolean(a.href)));
}
