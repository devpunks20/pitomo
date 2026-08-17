#!/usr/bin/env bash
# Promote a Telegram user to Pitomo admin (CMS access).
# Usage:
#   ./scripts/promote-admin.sh --tg-id '<telegram_id>'
#   DATABASE_URL=postgres://... ./scripts/promote-admin.sh --tg-id '123456'
#
# The user must already exist (one product Telegram login first).
# Idempotent: re-running on an admin is a no-op success.

set -euo pipefail

TG_ID=""
DEMOTE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --tg-id)
      TG_ID="${2:-}"
      shift 2
      ;;
    --demote)
      DEMOTE=1
      shift
      ;;
    -h|--help)
      echo "Usage: $0 --tg-id <telegram_id> [--demote]"
      echo "Requires DATABASE_URL (or loads from .envs/.env.api if present)."
      exit 0
      ;;
    *)
      echo "Unknown arg: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$TG_ID" ]]; then
  echo "error: --tg-id is required" >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  ROOT="$(cd "$(dirname "$0")/.." && pwd)"
  if [[ -f "$ROOT/.envs/.env.api" ]]; then
    DATABASE_URL="$(grep -E '^DATABASE_URL=' "$ROOT/.envs/.env.api" | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
  fi
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "error: DATABASE_URL is not set" >&2
  exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "error: psql not found" >&2
  exit 1
fi

FLAG="true"
ACTION="promoted"
if [[ "$DEMOTE" -eq 1 ]]; then
  FLAG="false"
  ACTION="demoted"
fi

RESULT="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -v tg_id="$TG_ID" -v flag="$FLAG" -tAc \
  "UPDATE users SET is_admin = (:'flag' = 'true'), updated_at = NOW() WHERE tg_id = :'tg_id' RETURNING id, tg_id, is_admin;")"

if [[ -z "$RESULT" ]]; then
  echo "error: no user with tg_id=${TG_ID}. Log in via Telegram once, then retry." >&2
  exit 1
fi

echo "OK: user ${ACTION}: ${RESULT}"
