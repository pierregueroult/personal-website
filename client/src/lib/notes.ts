// Notes as the pages read them, at build time only (astro:content is not available in the browser).
import { getCollection, type CollectionEntry } from "astro:content";
import { DRAFTS, sortNotes, type NoteListing } from "../data/notes";

export type Note = CollectionEntry<"notes">;

/** Published notes, newest first. */
export async function publishedNotes(): Promise<Note[]> {
  const notes = await getCollection("notes");
  return notes.sort((a, b) => b.data.published.localeCompare(a.data.published));
}

export const listing = (note: Note): NoteListing => ({
  slug: note.id,
  title: note.data.title,
  published: note.data.published,
  tags: note.data.tags,
  minutes: note.data.minutes,
  preview: note.data.preview,
  href: `/notes/${note.id}`,
});

/** A note's facts for the structured data and the feed. */
export const postFacts = (note: Note) => ({ slug: note.id, ...note.data });

/** Every line of the notes index: published notes and drafts, newest first. */
export async function allListings(): Promise<NoteListing[]> {
  return sortNotes([...(await publishedNotes()).map(listing), ...DRAFTS]);
}

/** Where a listing points: its page, or, while it is a draft, `fallback` (its line in the index by default). */
export const listingHref = (note: NoteListing, fallback = `/notes#${note.slug}`): string => note.href ?? fallback;
