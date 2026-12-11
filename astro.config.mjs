import { defineConfig } from "astro/config";

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: "https://noevalmont.dev",
  // keep the hand-written URLs: about.astro -> /about.html, work/index.astro -> /work/index.html
  build: { format: "preserve" },
  // keep whitespace between inline elements exactly as written
  compressHTML: false,
});
