---
name: lighthouse-ab
description: Measure a change to the site against the current version with interleaved Lighthouse runs (performance, accessibility, best practices, SEO), and sweep every page for sideways overflow and console errors at phone and desktop widths, in each reading mode. Use before proposing a commit that touches pages, styles, scripts, fonts, headers or dependencies, and whenever asked to "mesurer", compare performance or check mobile rendering.
---

# Lighthouse A/B and page sweep

A is the version people get today, B is the change. Both are served the same way, by the
production image, so the only difference measured is the change.

## 1. Serve A and B

Build each side with the Dockerfile at the repository root.

```bash
# B: the working tree
docker build -q -t pierre-engineering:b . && docker run -d --rm --name lh-b -p 8202:80 pierre-engineering:b
# A: main, built from a separate worktree so the working tree is untouched
git worktree add <scratch>/base main
docker build -q -t pierre-engineering:a <scratch>/base && docker run -d --rm --name lh-a -p 8201:80 pierre-engineering:a
```

Remove the worktree (`git worktree remove <scratch>/base`) and stop the containers when done.

To check that hosting changed nothing, take production as one side: `https://pierre.engineering`
against the same commit served by its image. Production answers over HTTP/2, the local server
over HTTP/1.1, so production's FCP comes out a little lower: that gap is the protocol.

## 2. Run the A/B

```bash
.claude/skills/lighthouse-ab/scripts/ab.sh <scratch>/lh <tag> http://127.0.0.1:8201 http://127.0.0.1:8202 .claude/skills/lighthouse-ab/pages.txt
```

- Mobile emulation (the Lighthouse default), Lighthouse pinned to 13.8.0, 5 runs per side.
- Runs are interleaved and the order flips each round: A then B, then B then A.
- `pages.txt` pairs a name with its path on A and on B. When a page moves or splits, point A at
  its old path so the comparison still means something.
- About 30 s per run: 9 pairs take roughly 45 minutes. Run it in the background.
- `scripts/summary.mjs` prints medians per side, then the audits B fails that A passes. Rerun it
  alone on the same tag to reread results. Use a new tag for each A/B: reports of an older run
  under the same tag would join the medians.

## 3. Read the results

- Scores: any drop below 100 on B is a regression to explain or fix, whatever the median says.
- FCP and LCP: differences under 30 ms are noise on this machine. Look at a gap only when it
  holds across the 5 runs.
- CLS above 0.001 on B: find the shifting node in a B report,
  `audits["layout-shifts"].details.items[].node.snippet`. On this site it is usually an element
  that JavaScript fills or animates after the first paint.
- `B fails, A passes`: open `audits[<id>].details.items` in one B report for the failing nodes.
- Page weight: each page's HTML, compressed, has to fit the first TCP window (about 14.6 KB).
  Above it, Lighthouse simulates one extra round trip and FCP jumps by about 150 ms. Check it
  on the build:
  ```bash
  cd client/dist && for f in $(find . -name '*.html' ! -path './og/*'); do printf "%6d %s\n" $(brotli -c -q 11 $f | wc -c) $f; done | sort -rn | head
  ```

## 4. Sweep every page

```bash
node .claude/skills/lighthouse-ab/scripts/sweep.mjs http://127.0.0.1:8202 320 plain
node .claude/skills/lighthouse-ab/scripts/sweep.mjs http://127.0.0.1:8202 390 ink
node .claude/skills/lighthouse-ab/scripts/sweep.mjs http://127.0.0.1:8202 1440 lettering
```

- Visits every page in the served site's `sitemap-0.xml`, plus `/404`.
- Lists the elements that end past the viewport without a scrolling or clipping ancestor, and
  every console error and warning. A CSP block shows up as a console error.
- The 404 page's own 404 response is expected and filtered out.
- Exit code 0 means clean. Cover 320 (iPhone SE), 390 and 1440, and the `lettering` mode at 320:
  OpenDyslexic is much wider than Geist.
- `scripts/cdp.mjs` is the browser driver behind it. It takes a JSON plan
  (`{ width, height, touch, reducedMotion, steps: [{ go, settle }, { eval }, { shot }, { pdf }, { wait }, { click }, { key }] }`)
  for screenshots and one-off checks. It expects Chrome in `/Applications`.

## 5. Report

Give a table with A and B per page: the four scores, FCP, CLS and weight. Say how many runs and
that they were interleaved. Name every regression with its cause, or say plainly that it is not
explained yet.
