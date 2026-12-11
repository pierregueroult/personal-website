import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { SITE_NAME } from "../data/site";
import { publishedNotes } from "../lib/notes";

// Every MDX file in src/content/notes is a published note, so it is in the feed as soon as it exists.
export const GET: APIRoute = async (context) =>
  rss({
    title: `Notes, ${SITE_NAME}`,
    description: "Technical notes on Postgres, Rust, CI and working with coding agents, written when something was learned the hard way.",
    site: context.site ?? "http://localhost",
    trailingSlash: false,
    customData: "<language>en</language>",
    items: (await publishedNotes()).map((note) => ({
      title: note.data.title,
      description: note.data.description,
      link: `/notes/${note.id}`,
      pubDate: new Date(`${note.data.published}T00:00:00Z`),
      categories: note.data.tags,
    })),
  });
