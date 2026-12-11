import { access, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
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
  integrations: [markdownTwins()],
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
