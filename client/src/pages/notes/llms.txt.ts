import type { APIRoute } from "astro";
import { notesIndex } from "../../data/summary";
import { publishedNotes } from "../../lib/notes";

export const GET: APIRoute = async ({ site }) => {
  const notes = (await publishedNotes()).map((note) => ({ title: note.data.title, href: `/notes/${note.id}`, line: note.data.description, published: note.data.published }));
  return new Response(notesIndex(site ?? new URL("http://localhost"), notes), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
