import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { PUBLISHED_NOTES } from "../data/notes";
import { SITE_NAME } from "../data/site";

// Every note page has its entry in PUBLISHED_NOTES, or the build stops: a new note cannot miss the feed.
const notePages = Object.keys(import.meta.glob("./notes/*.astro"))
  .map((file) => file.replace(/^\.\/notes\/(.*)\.astro$/, "$1"))
  .filter((slug) => slug !== "index");
const missing = notePages.filter((slug) => !PUBLISHED_NOTES.some((note) => note.slug === slug));
if (missing.length) throw new Error(`Notes missing from src/data/notes.ts, so from the RSS feed: ${missing.join(", ")}`);

export const GET: APIRoute = (context) =>
  rss({
    title: `Notes, ${SITE_NAME}`,
    description: "Technical notes on Postgres, Rust, CI and working with coding agents, written when something was learned the hard way.",
    site: context.site ?? "http://localhost",
    trailingSlash: false,
    customData: "<language>en</language>",
    items: PUBLISHED_NOTES.map((note) => ({
      title: note.title,
      description: note.description,
      link: `/notes/${note.slug}`,
      pubDate: new Date(`${note.published}T00:00:00Z`),
      categories: note.tags,
    })),
  });
