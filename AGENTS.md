# pierre.engineering

The personal site of Pierre Guéroult, drawn as sheets on a green cutting mat: rulers on the
edges, a cartouche in the corner, notes in yellow pen. The identity, contact links, availability
and "shipped" figures live in `client/src/data/site.ts`, the Now revisions in
`client/src/data/now.ts`. The activity grid reads `client/src/data/activity.json`, a snapshot of
daily totals taken with `bun run activity` (needs `gh` and `glab` logged in, and the work GitLab
host as `GITLAB_HOST` in the ignored `client/.env`). The "probably
doing" line in the top bar follows the week written in `client/src/lib/status.ts`.
After a deploy, `bun run indexnow` tells the IndexNow engines which pages changed (its key is
the 32-hex `.txt` file in `client/public`).
No third party's personal data in pages, tests or fixtures: test data stays invented (Hôtel
Brumelonde Group, Auberge de Marnegrise, Hôtel Vaulnaire).

## Layout

- `client/`: the site, Astro 7, built static (`client/dist`), bun for packages and tests.
  - `brand/`: the LinkedIn banner and the email signature, drawn in HTML with the site's mat
    and rendered by `bun run brand` (headless Chrome). The banner PNG stays here; the signature
    image goes to `public/brand/signature.png`, served by the site for `brand/signature.html`.
  - `templates/`: the demo projects, note, off-the-desk chapters and their components, kept as
    models. It mirrors `src/`: move a file back to the same path to use it. Not built nor checked.
  - `src/pages/`: one file per page; `*.ts` endpoints build `llms.txt`, `index.md`, `robots.txt`, `rss.xml`.
  - `src/layouts/Sheet.astro`: the frame every page uses (rulers, topbar, cartouche, scripts).
  - `src/components/SiteHead.astro`: meta, fonts, JSON-LD and the inline script that applies
    the reading modes before the first paint.
  - `src/scripts/`: one script per page that needs one, plus the shared ones loaded by `site.ts`
    (`reading`, `app`, `palette`, `motion`). Animation is GSAP.
  - `src/content/notes/*.mdx`: published notes, one file each, frontmatter checked by
    `src/content.config.ts`, drawn with `src/components/note/` and rendered by
    `src/pages/notes/[slug].astro`. The index, the cover, RSS, sitemap dates and JSON-LD read
    them (`src/lib/notes.ts`).
  - `src/content/work/*.mdx`: one project each, a drawer of the plan chest; a body plus
    `caseStudy` makes its case study at `/work/<name>` (`src/pages/work/[slug].astro`). The plan
    chest, llms.txt, sitemap dates and JSON-LD read them (`src/lib/work.ts`).
  - `src/content/chapters/*.mdx`: one off-the-desk chapter each, at `/off-the-desk/<name>`
    (`src/pages/off-the-desk/[slug].astro`), drawn with `src/components/chapter/`. The hub reads
    them (`src/lib/chapters.ts`); its card drawings are `src/components/chapter/cards/<name>.astro`.
  - To publish a note, a project or a chapter from a draft, follow `.claude/skills/publish`.
  - `src/data/`: page data (JSON and TS). `notes.ts` holds the notes still in draft,
    `summary.ts` feeds `llms.txt` and the home page's Markdown twin.
  - `src/styles/global.css` holds the tokens and shared rules; `src/styles/pages/*.css` holds one
    page each.
  - `src/lib/html-to-markdown.ts`: turns a built page's `<main>` into its Markdown twin.
- `server/`: `sheet-server`, a Rust file server with the standard library only. It serves the
  `.md` twin when a request accepts `text/markdown`, sends precompressed files, real 404s and
  the security headers. Env: `PORT`, `ROOT`, `WORKERS`.
- `Dockerfile`: builds both, then ships the binary and `dist` in a `scratch` image.

## Commands

```bash
cd client && bun install --frozen-lockfile
bun run dev                 # dev server
bun run build               # astro check, then the build (Markdown twins included)
bun test                    # unit tests (Markdown twins, dates, status, notes, work, chapters)

cd server && cargo test --release --locked && cargo build --release --locked
PORT=4321 ROOT=client/dist server/target/release/sheet-server   # from the repo root: the built site as production serves it

docker build -t pierre-engineering . && docker run --rm -p 8080:80 pierre-engineering
```

## Rules the site depends on

- **First TCP window.** Each page's HTML, brotli-compressed, stays under about 14 KB (the
  heaviest is 10.7 KB today). Above that, every visit pays an extra round trip. Measure after
  any change to markup, inline styles or the head (command in the `lighthouse-ab` skill). When a
  page outgrows it, split it, as `off-the-desk` was split into one page per chapter. CSS is
  inlined in every page, so styles only a few visitors need (the legend, the red pen) live in
  `src/styles/extras.css`, fetched by `src/scripts/extras.ts` the first time they open.
- **Page weight pass.** After the build, `pageWeight()` in `client/astro.config.mjs` (logic in
  `src/lib/page-weight.ts`) trims each page: it keeps only the rules whose classes and ids appear
  in the page or in the scripts it loads, moves `@media print` and `@page` to a `media="print"`
  stylesheet, and rewrites the CSP. A class built at run time must appear whole in the script
  (`"is-open"`) or as a prefix before `${` (`` `status--${level}` ``), or its rule is dropped.
- **Content Security Policy.** `security.csp` in `client/astro.config.mjs` puts a CSP meta tag
  in every page; `pageWeight()` moves it to the end of `<head>` and drops its hashes, so the
  head's inline elements run and any inline script or `<style>` in the body is refused (the build
  fails if one is written there). Everything loads from the site's own
  origin: no CDN, no third-party script, font or image. Shiki is off, because it is incompatible
  with the CSP. A CSP block shows up as a console error, which the sweep catches.
- **Fonts.** Through the Astro Fonts API (`fonts` in `astro.config.mjs`) with local Fontsource
  files, latin subset only. Preload only the faces the first screen uses. OpenDyslexic is
  declared but never preloaded, so only readers who turn the lettering mode on download it.
- **Colors.** Use the tokens in `:root` (`--mat`, `--ink`, `--soft`, `--pen`...). The ink mode
  (`data-ink="on"` on `<html>`) redefines them for high contrast. A hard-coded color escapes it,
  so it must clear 7:1 on `#04140d` too.
- **Reading modes.** `ink` and `lettering` are toggled from the cartouche and the ⌘K palette,
  stored in `localStorage` and applied in `<head>`. `lettering` swaps in OpenDyslexic, which is
  far wider: test layouts with it at 320 px.
- **Small screens.** Down to 320 px with no sideways scroll. Grid tracks use
  `minmax(0, 1fr)`, not `1fr`. Wide tables, code and diagrams scroll inside their own frame
  (`.table-wrap`, `.code pre`, `.diagram`).
- **Agents and crawlers.** Every page gets a Markdown twin at build time. Elements a reader
  cannot use in text (svg, buttons, forms) are skipped. A new page or note also goes into
  `src/data/summary.ts`, and a new note into `src/data/notes.ts`: the build fails if a note
  page is missing from the feed. The sitemap comes from `@astrojs/sitemap`.
- **Structured data.** SiteHead writes one JSON-LD `@graph` per page from `src/lib/schema.ts`:
  the page, its breadcrumb, and the nodes the page passes in `schema` (`pageType` names the
  kind of page). A new page also gets a date in `src/data/updated.ts`, bumped when its content
  changes for a reader: the sitemap's `<lastmod>` and `dateModified` read it, and a test fails
  when a page is missing.
- **Icons and `/.well-known`.** Raster icons are generated from `public/favicon.svg` by
  `sh icons/build.sh` (ImageMagick). The server hides every dot path except `/.well-known` at
  the top of the site, where `security.txt` (expires a year after each build) and `gpc.json` live.
- **Pen notes.** Decorative, so `aria-hidden="true"` and `pointer-events: none`, and they hide
  wherever they would cover content.
- **Motion.** Respect `prefers-reduced-motion`. Do not fill or animate elements in a way that
  shifts the layout after the first paint: reserve the box in CSS (see `.odo__digits`).

## Verifying a change

1. `bun run build` (type check included), `bun test`, and `cargo test` when `server/` changed.
2. Sweep every page at 320, 390 and 1440 px, in each reading mode, for overflow and console
   errors: the `lighthouse-ab` skill, `scripts/sweep.mjs`.
3. Measure against the current version with interleaved Lighthouse runs: the `lighthouse-ab`
   skill. Explain or fix any regression before proposing the commit.
4. After a deployment that touches routes, headers or agent-facing files: the `agentic-audit` skill.
5. Look at screenshots of what changed. A passing measure does not show a broken layout.

## Commits

Conventional Commits in English, `type(scope): subject`, 72 characters at most for the whole
header, in the imperative. Scopes in use: `site`, `styles`, `repo`. Use `feat` only for a new
capability: polish is `fix`, `refactor` or `style`. Pin every dependency to an exact version.

## Deployment

The site runs on a single VPS: `deploy/compose.yaml` builds the `Dockerfile` image and puts Caddy
in front of it for TLS (`deploy/caddy/Caddyfile`). Push to `main`, then
`DEPLOY_HOST=<ssh host> deploy/deploy.sh`: the VPS pulls `main`, rebuilds the image with its tests
and swaps it. The site is indexed and followed: no response carries a robots header. Keep the
host, its address and any server detail out of this public repository.

## Writing

Site copy in English, short and concrete, in the voice of the person on the sheet. Hyphens and
commas, never em dashes.
