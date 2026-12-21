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
docker image prune -f >/dev/null
docker compose -f deploy/compose.yaml ps --format '{{.Service}} {{.State}}'"
