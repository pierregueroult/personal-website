---
name: publish
description: Turn a draft written by the site's author (French or English, prose with rough schema markers) into a published note, work project or off-the-desk chapter on the site, in English, with its diagrams redrawn in the house style. Use when given a draft to publish, "publie cette note", "ajoute ce projet", "intègre ce brouillon", or a new note, project, case study or off-the-desk chapter to add.
---

# Publish a draft

The author writes the content. The agent integrates it: frontmatter, translation, diagrams,
checks. The words stay the author's.

## 1. Read the draft, classify it

- **Note** (technical, one lesson): sections 2 to 6.
- **Work project** (a drawer of the plan chest, with or without a case study): sections 2, 4,
  5 and 6, with section 3b instead of 3.
- **Off-the-desk chapter** (a hobby measured like a system): sections 2, 5 and 6, with section
  3c instead of 3 and 4.

## 2. Language and voice

- Notes are always in English. A French draft is translated, not rewritten: same order,
  same claims, same examples, same jokes where they survive. Keep the author's short
  sentences.
- AGENTS.md "Writing" applies: hyphens and commas, never em dashes; numbers as on the rest of
  the site (`40 €`, `91 %`, `3 ms`).
- Do not add facts, figures, sections or conclusions. Edits you think would help (a cut, a
  clearer title, a missing step) go in a list for the author, after the preview, never in the
  file.
- Every person, company and customer stays invented (see AGENTS.md). A real name in a draft is
  flagged, not published.

## 3. The file

`client/src/content/notes/<slug>.mdx`, slug in kebab case from the title. The frontmatter is
checked by `client/src/content.config.ts`: read it for the fields and their limits. The build
stops on a missing or malformed field.

- `published`: the date the author gives, else today. `updated`: same as `published` for a new
  note; bump it when a later edit changes what a reader learns.
- `number`: one more than the highest `number` in `src/content/notes`.
- `minutes`: words / 220, rounded up, plus one per diagram.
- `description` (meta, RSS, under 160 characters) and `dek` (the paragraph under the title)
  come from the draft's own words when it has an intro.
- If the draft's slug is in `DRAFTS` (`client/src/data/notes.ts`), remove that entry: the note
  is now published.

Headings are `##`, in sentence case. They become the "on this page" list (shown from three
sections) and their anchors.

## 3b. A project

`client/src/content/work/<name>.mdx`, checked by the `work` collection in
`client/src/content.config.ts`. The frontmatter is the drawer: `problem`, `decision`, `result`
and `role` are one or two sentences each, in the author's words; `dim` only when the draft gives
a before and an after figure (`ratio` = after / before, raised to about .1 when it would draw
too short to read); `llms` is the project's line in llms.txt.

- `ref`: the next free `A-nn`. Drawers are filed by ref, so a new project goes at the end
  unless the author says where; renumbering the others changes their addresses in the palette.
- A case study is the file's body plus `caseStudy` in the frontmatter: one without the other
  stops the build. Without a body, the drawer links nowhere (or to `link`, or says "case study
  in progress" with `wip: true`).
- `caseStudy.headline`: the one number the study is about, with the drawer's `dim` bars next to
  it. `pageTitle` when the heading is too long or too clever for a search result.
- Typical case study sections: the problem, constraints, architecture, the key decision,
  results, where agents helped, what I'd change. Use the author's, not these, when they differ.

## 3c. An off-the-desk chapter

`client/src/content/chapters/<name>.mdx`, checked by the `chapters` collection in
`client/src/content.config.ts`, rendered at `/off-the-desk/<name>` and as a card on the hub.
Read `strength.mdx`, `driving.mdx` and `running.mdx` first: a new chapter is built the same way.

- Frontmatter: `number` and `letter` are the next free ones (chapters run in `number` order);
  `lede` is the paragraph under the title, `summary` the hub card's one or two sentences, both
  in the author's words. `next` only for the last chapter, whose link leaves the section.
- The hub card needs a detail drawing, `client/src/components/chapter/cards/<name>.astro`: one
  object of the hobby drawn as a 240 by 180 technical detail, `.ln` strokes with
  `pathLength="1"` (drawn in on load), one `.pen` stroke for the detail that matters, a
  `.detail__dim` dimension line, and a pen note placed by a `note--<word>` class in
  `off-the-desk.css`. Copy the closest existing card. `tests/chapters.test.ts` fails without it.
- The hub's description names the hobbies by hand: update
  `client/src/pages/off-the-desk/index.astro`'s `description` when a chapter adds one.
- The body uses the chapter components in `client/src/components/chapter/` (each header comment
  has an example), plus `<Code>` from `note/`:

| Draft says | Use |
| --- | --- |
| the year's headline numbers | `<Tiles>` (3 or 4) |
| a titled part with a sub-line | `<Section title sub>`; its anchor is `#h-<id>` |
| progress as dated steps | `<Changelog>` (git log style) |
| maintenance, problems, milestones | `<IncidentLog>` |
| personal bests against last season | `<Records>` |
| goals with a target, met or missed | `<Objectives>` |
| how a total splits (zones, shares) | `<Shares>` |
| two short parts side by side | `<Pair>` around two `<Section>` |

- A chart of the chapter's own data (a replay, a map, a gauge) is a component in
  `components/chapter/<name>/`, its data in `src/data/off-the-desk-<name>.json`, drawn by
  `src/scripts/<name>.ts` with `chart-kit.ts`, and loaded once by
  `components/chapter/<name>/Script.astro`. Ask before building one: it is the costly part.

## 4. Components

Import them at the top of the MDX file, from `../../components/note/`. Read each component's
header comment for its props and an example.

| Draft says | Use |
| --- | --- |
| `[schéma : ...]` / `[diagram: ...]` showing who calls whom, in order | `<Sequence>` |
| states and transitions | `<States>` |
| services, boxes and arrows, what talks to what | `<Architecture>` |
| any other drawing | `<Figure>` with `dg-*` classes inside (see `Figure.astro`) |
| a code block with a file name | `<Code file="...">` around a fenced block |
| a margin remark, an aside in the author's voice | `<Sidenote>` |
| a comparison with yes / no cells | a Markdown table, `<Verdict yes>` / `<Verdict no>` in cells |

Diagrams:

- `label` is required: one sentence saying what the drawing shows. It is what screen readers
  and the Markdown twin get, so it must stand alone.
- `caption` is lower case, no final period; `fig` numbers run from 1 in the note.
- One thing per drawing is yellow (`hot`): the step or state the paragraph is about. One
  handwritten `note` at most.
- The draw-on animation (wires and pen strokes drawn as the figure scrolls in, nothing under
  reduced motion) comes from `src/scripts/motion-run.ts`: no animation code in the note.
- A drawing none of the components can make: ask before adding a new component, and when
  added, give it a header comment with an example like the others.

## 5. Outside the note

The notes index, the cover's latest notes, the RSS feed, the plan chest, llms.txt, the sitemap
dates and the JSON-LD read the collections. These do not:

- the ⌘K palette (`client/src/scripts/palette.ts`): add an entry, `tests/notes.test.ts`,
  `tests/work.test.ts` and `tests/chapters.test.ts` fail without it;
- the cover's "Selected work" (`client/src/pages/index.astro`): hand-written on purpose, ask
  the author before touching it;
- the sharing card `public/og/<slug>.png`: made from `client/og/card.html` (its comment says
  how). Until it exists the page uses the card of its index (notes or work). Chapters share the
  off-the-desk card.

## 6. Check, then show

```bash
cd client && bun test && bun run build
for p in notes/<slug> notes work/<name> work off-the-desk/<name> off-the-desk index; do printf "%s " $p; brotli -c -q 11 dist/$p.html | wc -c; done
```

- Each page stays under the budget in AGENTS.md "First TCP window".
- Serve `dist` with the production server (AGENTS.md "Commands"), run the `lighthouse-ab`
  sweep, and screenshot every figure at 390 and 1440 px, plain and ink.
- Show the author: the screenshots, the page address, the list of suggested edits, and the
  passages where the translation had to choose. Commit only once they approve.
