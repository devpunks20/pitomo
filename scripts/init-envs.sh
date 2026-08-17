#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/.envs"
for pair in "api:.env.api" "db:.env_db" "web:.env.web" "front:.env.front" "worker:.env.worker" "admin:.env.admin"; do
  dst="${pair##*:}"
  src="${dst}.example"
  if [[ -f "$dst" ]]; then
    echo "skip $dst (exists)"
  else
    cp "$src" "$dst"
    echo "created $dst"
  fi
done
echo "Edit .envs/.env.* / .env_db with real secrets before compose up."
