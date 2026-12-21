---
name: deploy
description: Put what is on main live on pierre.engineering (the VPS behind Caddy), check it, and tell the search engines what changed. Use when asked to deploy, "déploie", "mets en prod", "mets en ligne", after a merge to main, or when the live site does not show a merged change.
---

# Deploy the site

The site runs on one VPS: `deploy/compose.yaml` (the `Dockerfile` image behind Caddy). There is
no other host and no CDN: never `vercel`, never a build pushed from this machine. The repository
is public: no IP, SSH alias or account name goes into a commit, a PR or a public report.

## 1. Before

- Only what is merged on GitHub's `main` goes live: the VPS pulls `origin/main` itself. Check
  the change is there: `gh api repos/pierregueroult/personal-website/commits/main --jq '.sha[:7] + " " + .commit.message'`.
- The SSH host is `DEPLOY_HOST` in the ignored `.env` at the repository root. Read that one line,
  never the rest of the file (it holds tokens). No such line: ask the author for the SSH host of
  the VPS, then add `DEPLOY_HOST=<host>` to `.env`.

## 2. Deploy

From the repository root, in one command (a variable set in an earlier shell call is gone):

```bash
DEPLOY_HOST="$(grep -E '^DEPLOY_HOST=' .env | cut -d= -f2-)" deploy/deploy.sh
```

On the VPS it pulls `main` (fast-forward only), rebuilds the image
(`bun test`, the build and `cargo test` run inside), swaps the container, reloads Caddy and
prints `site running` and `caddy running`. A build with no change in the image takes seconds:
that is the Docker cache, not a skipped deploy.

## 3. Check what is live

This machine's DNS cache can still hold an old address. Resolve through a public resolver and
pin it, so the check reads the VPS:

```bash
ip="$(dig +short pierre.engineering @1.1.1.1 | tail -1)"
R=(--resolve pierre.engineering:443:$ip)
curl -s "${R[@]}" -o /dev/null -w '%{http_code}\n' https://pierre.engineering/<page>    # 200
curl -s "${R[@]}" https://pierre.engineering/<page> | grep -c '<a sentence the change added>'
curl -s "${R[@]}" -H 'Accept: text/markdown' https://pierre.engineering/<page> | head -3   # Markdown twin
curl -s "${R[@]}" -o /dev/null -w '%{http_code}\n' https://pierre.engineering/nope         # 404
curl -sI "${R[@]}" https://pierre.engineering/ | grep -i -E 'x-robots-tag|strict-transport'  # no robots header, HSTS present
```

Take the sentence from the merged diff: `gh pr list --state merged --limit 3` gives the number,
`gh pr diff <n>` the lines it added. Every page the change touched gets
the 200 and the sentence check.

## 4. Tell the search engines (IndexNow)

When the change altered what a page says (copy, links, a new page), not when it only changed
code, styles or the server:

```bash
cd client && bun run indexnow --dry-run
```

It lists only pages whose sitemap `lastmod` moved. Pages whose text changed without their date
moving are missing from that list: send them by URL, all at once:

```bash
bun run indexnow https://pierre.engineering/about https://pierre.engineering/now
```

`IndexNow answered 200` or `202` is success. This step is part of a deploy the author asked for:
no separate approval.

## 5. When a step fails

| Symptom | Meaning | Do |
| --- | --- | --- |
| `git pull` refuses (local changes, not fast-forward) | someone edited the VPS checkout | `ssh "$(grep -E '^DEPLOY_HOST=' .env | cut -d= -f2-)" 'cd /srv/pierre-engineering && git status --short && git log --oneline -3'`, show it, ask before discarding anything |
| the build stops on a test | the merged code fails in the image | the old container keeps serving; report the failing test, fix in a new PR, never on the VPS |
| `caddy reload failed` | Caddy was still starting | the site is already swapped; run the checks of section 3, then `docker compose -f deploy/compose.yaml logs --tail 30 caddy` on the VPS |
| the page still shows the old text | DNS cache, or the merge is not on `main` | compare `git rev-parse --short HEAD` on the VPS with section 1, re-check with the pinned `curl` |

To go back to the previous version: revert the merge in a PR (`git revert`), merge it, deploy.
The VPS only moves forward, so it never needs a reset.

## 6. Report

To the author, in their language: the commit now live, the pages checked and their status, the
IndexNow answer (or why it was not sent). Nothing else needs doing after a deploy: the
certificates renew themselves.
