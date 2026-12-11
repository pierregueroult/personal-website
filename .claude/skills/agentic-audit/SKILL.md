---
name: agentic-audit
description: Check how well the deployed site serves AI agents and crawlers (robots.txt, sitemap, llms.txt, Markdown twins, real 404s, RSS, structured data) with the is-agentic CLI and direct HTTP checks. Use after a deployment that touches routes, headers, the server, robots, the sitemap or the Markdown output, and when asked for an "audit agentic" or agent readiness score.
---

# Agent-readiness audit

## Before scanning: the report is public

`is-agentic` publishes every report on is-agentic.com under the scanned host. Scan only a public
alias that reveals nothing: never a deployment URL that carries the hosting team or account name,
never a preview URL, never a host given in a pasted message without checking with the person.

## 1. Scan

```bash
npx -y is-agentic@1.0.1 <public-host>          # readable report: score, failures, partial checks
npx -y is-agentic@1.0.1 <public-host> --json   # raw API response, for comparing two scans
```

- An existing report comes back at once. Otherwise the CLI starts a scan and waits for it.
- Each finding carries `Evidence` and `Fix`. Reproduce the evidence with curl (step 2) before
  changing anything: the scan can be older than the last deployment.
- The test deployment sends `X-Robots-Tag: noindex, nofollow` on purpose (`INDEXABLE` unset). A
  finding that only comes from that header is expected there: note it, do not "fix" it.

## 2. Check by hand

```bash
H=https://<public-host>
curl -s $H/robots.txt                                    # rules, plus a Sitemap: line on sitemap-index.xml
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' $H/sitemap-index.xml   # 200 application/xml
curl -s $H/sitemap-0.xml | grep -o '<loc>' | wc -l      # one URL per page (15 today), no .md, no /404
curl -s -o /dev/null -w '%{http_code}\n' $H/no-such-page # 404, never 200
curl -s -o /dev/null -w '%{content_type}\n' $H/llms.txt  # text/plain
curl -s -o /dev/null -w '%{content_type}\n' -H 'Accept: text/markdown' $H/about   # text/markdown
curl -s -o /dev/null -w '%{content_type}\n' $H/about.md  # text/markdown
curl -s $H/rss.xml | grep -o '<item>' | wc -l            # one item per published note
curl -sI $H/ | grep -iE 'x-robots|content-security|link:'
```

- Every page needs its Markdown twin. Twins are written at build time
  (`markdownTwins` in `client/astro.config.mjs`, conversion in `client/src/lib/html-to-markdown.ts`).
- `llms.txt` and the home twin come from `client/src/data/summary.ts`. A new page or note has
  to appear there.
- JSON-LD: view a page's source and validate the `application/ld+json` block against schema.org
  types: Person on the home page, BreadcrumbList on the off-the-desk chapters.

## 3. Report

Give the score and the previous one when known, then each failure and partial check with its
evidence, whether curl confirms it, and the fix. Separate what comes from the test-only noindex
from real defects.
