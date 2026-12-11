import { defineConfig } from "astro/config";

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: "https://noevalmont.dev",
  // keep the hand-written URLs: about.astro -> /about.html, work/index.astro -> /work/index.html
  // about.html, work.html... served as /about, /work by the host (cleanUrls in vercel.json)
  // CSS inlined in each page: no render-blocking request before the first paint.
  build: { format: "file", inlineStylesheets: "always" },
  trailingSlash: "never",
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
