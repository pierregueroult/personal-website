#!/usr/bin/env bash
# Interleaved Lighthouse A/B: for each run, every page pair is measured on A and B,
# alternating which goes first, so drift on the machine hits both sides alike.
# usage: ab.sh <out-dir> <tag> <base-url-a> <base-url-b> <pairs-file> [runs]
# pairs-file lines: name|path-on-a|path-on-b (paths without the leading slash, # for comments)
set -euo pipefail
OUT=$1; TAG=$2; A=${3%/}; B=${4%/}; PAIRS=$5; RUNS=${6:-5}
mkdir -p "$OUT"
for i in $(seq 1 "$RUNS"); do
  while IFS='|' read -r name pa pb; do
    case "$name" in ''|\#*) continue ;; esac
    if [ $((i % 2)) -eq 1 ]; then order="a b"; else order="b a"; fi
    for v in $order; do
      if [ "$v" = a ]; then url="$A/$pa"; else url="$B/$pb"; fi
      npx -y lighthouse@13.8.0 "$url" --quiet --chrome-flags="--headless=new" \
        --output=json --output-path="$OUT/$TAG-$v-$name-$i.json" >/dev/null 2>&1 \
        || echo "run failed: $v $name $i" >&2
    done
  done < "$PAIRS"
done
node "$(dirname "$0")/summary.mjs" "$OUT" "$TAG" "$PAIRS"
