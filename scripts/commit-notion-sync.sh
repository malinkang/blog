#!/usr/bin/env bash
set -euo pipefail

source_id="${1:?usage: commit-notion-sync.sh <source-id>}"
generated_snapshot="$(mktemp)"
trap 'rm -f "$generated_snapshot"' EXIT

cp data/notion-diary.json "$generated_snapshot"
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

set_output() {
  if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
    printf '%s=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"
  fi
}

for attempt in 1 2 3 4 5; do
  fetch_ok=0
  for fetch_attempt in 1 2 3; do
    if git fetch origin main; then
      fetch_ok=1
      break
    fi
    sleep $((fetch_attempt * 2))
  done
  if [[ "$fetch_ok" -ne 1 ]]; then
    echo "::error::Unable to fetch origin/main"
    exit 1
  fi

  git reset --mixed origin/main
  if [[ "$source_id" == health ]]; then
    git add data/notion-health.json data/notion-health-routes.json apps/web/public/notion-diary/covers
  else
    git checkout origin/main -- data/notion-diary.json apps/web/public/notion-diary
    node scripts/merge-notion-snapshot.mjs \
      "--source=$source_id" \
      "--generated=$generated_snapshot"
    git add data/notion-diary.json apps/web/public/notion-diary
  fi

  if git diff --cached --quiet; then
    echo "No ${source_id} diary changes to commit."
    set_output changed false
    exit 0
  fi

  git commit --no-verify -m "chore: sync Notion ${source_id} data"
  if git push origin HEAD:main; then
    set_output changed true
    set_output commit "$(git rev-parse --short HEAD)"
    echo "Pushed ${source_id} diary sync at $(git rev-parse --short HEAD)."
    exit 0
  fi

  echo "Push raced with another sync (attempt ${attempt}); retrying with a fresh merge."
  sleep $((attempt * 2))
done

echo "::error::Unable to push ${source_id} diary sync after 5 attempts"
exit 1
