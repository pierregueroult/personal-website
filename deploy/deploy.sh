#!/bin/sh
# Deploys what is on origin/main: the VPS pulls it, rebuilds the image (tests included) and swaps it.
# Usage: DEPLOY_HOST=<ssh host from ~/.ssh/config> deploy/deploy.sh
# DEPLOY_DIR is the checkout on the VPS.
set -eu
host="${DEPLOY_HOST:?set DEPLOY_HOST to the SSH host of the VPS}"
dir="${DEPLOY_DIR:-/srv/pierre-engineering}"
ssh "$host" "set -eu
cd '$dir'
git pull --ff-only --quiet
docker compose -f deploy/compose.yaml up -d --build --remove-orphans
# up -d leaves a running Caddy alone: have it read the Caddyfile it may have just pulled.
# A Caddy it just recreated may not listen yet, so try a few times.
for attempt in 1 2 3 4 5; do
  docker compose -f deploy/compose.yaml exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 && break
  [ \$attempt -eq 5 ] && { echo 'caddy reload failed' >&2; exit 1; }
  sleep 2
done
docker image prune -f >/dev/null
docker compose -f deploy/compose.yaml ps --format '{{.Service}} {{.State}}'"
