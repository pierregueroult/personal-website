import { access, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import { UPDATED } from "./src/data/updated.ts";
import { htmlToMarkdown } from "./src/lib/html-to-markdown.ts";

/**
 * Writes a Markdown twin next to every built page: about.html gets about.md. The server sends it
 * when a request accepts text/markdown, and /about.md serves it directly. A page whose twin is
 * already built by an endpoint (index.md, written by hand) keeps it.
 */
function markdownTwins() {
  let site;
  return {
    name: "markdown-twins",
    hooks: {
      "astro:config:done": ({ config }) => {
        site = new URL(config.site ?? "http://localhost");
      },
      "astro:build:done": async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const pages = (await readdir(root, { recursive: true })).filter(
          (file) => file.endsWith(".html") && !file.startsWith("_astro"),
        );
        let written = 0;
        for (const page of pages) {
          const twin = `${root}/${page.slice(0, -".html".length)}.md`;
          const exists = await access(twin).then(() => true, () => false);
          if (exists) continue;
          const converted = htmlToMarkdown(await readFile(`${root}/${page}`, "utf8"), site);
          if (!converted) continue;
          await writeFile(twin, converted.markdown);
          written += 1;
        }
        logger.info(`${written} Markdown twins written`);
      },
    },
  };
}

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: "https://noevalmont.dev",
  // about.astro -> about.html, work/index.astro -> work.html, served as /about and /work by server/
  // CSS inlined in each page: no render-blocking request before the first paint.
  build: { format: "file", inlineStylesheets: "always" },
  trailingSlash: "never",
  // Shiki's inline styles would not pass the CSP below. Notes (MDX, src/content/notes) are
  // highlighted by Prism instead, which writes classes that src/styles/pages/note.css colours.
  markdown: { syntaxHighlight: false },
  // sitemap-index.xml and sitemap-0.xml list every page, each with the date it last changed
  // (src/data/updated.ts); robots.txt points to the index
  integrations: [
    mdx({ syntaxHighlight: "prism" }),
    sitemap({
      serialize(item) {
        const path = new URL(item.url).pathname.replace(/(.)\/$/, "$1");
        const date = UPDATED[path];
        return date ? { ...item, lastmod: date } : item;
      },
    }),
    markdownTwins(),
  ],
  // Self-hosted faces from the pinned Fontsource packages, latin subset only: nothing is fetched at
  // build time. Astro writes the @font-face rules, the preload links and a fallback face whose
  // metrics match each font, so the text keeps its size while the font loads.
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Geist",
      cssVariable: "--font-sans",
      fallbacks: ["system-ui", "sans-serif"],
      options: { variants: [{ src: ["@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"], weight: "100 900", style: "normal" }] },
    },
    {
      provider: fontProviders.local(),
      name: "Geist Mono",
      cssVariable: "--font-mono",
      fallbacks: ["ui-monospace", "Menlo", "monospace"],
      options: { variants: [{ src: ["@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2"], weight: "100 900", style: "normal" }] },
    },
    {
      provider: fontProviders.local(),
      name: "Architects Daughter",
      cssVariable: "--font-hand",
      fallbacks: ["Comic Neue", "cursive"],
      options: { variants: [{ src: ["@fontsource/architects-daughter/files/architects-daughter-latin-400-normal.woff2"], weight: "400", style: "normal" }] },
    },
    {
      // Only for the "lettering" reading mode: declared on every page, never preloaded,
      // so only readers who turn the mode on download it.
      provider: fontProviders.local(),
      name: "OpenDyslexic",
      cssVariable: "--font-dys",
      fallbacks: ["Verdana", "sans-serif"],
      options: {
        variants: [
          // One weight: the site sets 400 and 500, both served by this file; <strong> is emboldened by the browser.
          { src: ["@fontsource/opendyslexic/files/opendyslexic-latin-400-normal.woff2"], weight: "400", style: "normal" },
        ],
      },
    },
  ],
  // Content Security Policy as a <meta> on every page: scripts and <style> elements only run when
  // their hash was computed at build time. Style attributes (style="--v: .95") stay allowed: they
  // carry no script, and hashing each one would tie the policy to every value in the markup.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      styleDirective: {
        resources: [
          { resource: "'self'", kind: "element" },
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },
  // keep whitespace between inline elements exactly as written
  vite: {
    build: {
      rolldownOptions: {
        // one named chunk for GSAP, shared by every sheet and measured on the colophon
        output: { codeSplitting: { groups: [{ name: "gsap", test: /node_modules[\\/]gsap[\\/](?!Flip)/ }] } },
      },
    },
  },
});
