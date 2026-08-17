#!/usr/bin/env bash
set -euo pipefail

BASE="${PITOMO_BASE_URL:-http://127.0.0.1}"

echo "=== GET ${BASE}/admin/ ==="
code=$(curl -sf -o /dev/null -w '%{http_code}' "${BASE}/admin/" || true)
echo "/admin/ -> ${code}"
if [[ "$code" != "200" ]]; then
  echo "admin SPA smoke failed" >&2
  exit 1
fi

echo "=== GET ${BASE}/admin/api/auth/me (no token) ==="
me_code=$(curl -s -o /dev/null -w '%{http_code}' "${BASE}/admin/api/auth/me" || true)
echo "/admin/api/auth/me -> ${me_code}"
if [[ "$me_code" != "401" ]]; then
  echo "expected 401 without token, got ${me_code}" >&2
  exit 1
fi

echo "admin smoke ok"
