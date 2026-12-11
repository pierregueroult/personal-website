import { getCollection, type CollectionEntry } from "astro:content";

export type Chapter = CollectionEntry<"chapters">;

/** Every off-the-desk chapter, in reading order. */
export async function chapters(): Promise<Chapter[]> {
  const all = await getCollection("chapters");
  return all.sort((a, b) => a.data.number - b.data.number);
}

/** "chapter 01". */
export const chapterLabel = (chapter: Chapter): string => `chapter ${String(chapter.data.number).padStart(2, "0")}`;
