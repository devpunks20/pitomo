#!/usr/bin/env bash
# Smoke: public /api/health through app nginx (or direct backend).
set -euo pipefail

BASE_URL="${PITOMO_BASE_URL:-http://127.0.0.1:8080}"
# Prefer nginx lab publish; override for edge HTTPS:
#   PITOMO_BASE_URL=https://pitomo.rpcmesh.com ./scripts/smoke-health.sh

url="${BASE_URL%/}/api/health"
echo "GET $url"
code="$(curl -sS -o /tmp/pitomo-health.json -w '%{http_code}' "$url" || true)"
echo "HTTP $code"
cat /tmp/pitomo-health.json
echo
test "$code" = "200"
