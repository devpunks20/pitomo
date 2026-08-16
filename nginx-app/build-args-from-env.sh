#!/bin/sh
# Emit docker --build-arg=KEY=VAL flags from .envs/.env.web (one token each).
set -eu
ENV_FILE="${1:-.envs/.env.web}"
if [ ! -f "$ENV_FILE" ]; then
  echo "missing $ENV_FILE" >&2
  exit 1
fi
# shellcheck disable=SC1090
set -a
# shellcheck disable=SC1091
. "$ENV_FILE"
set +a
: "${VIRTUAL_HOST:?VIRTUAL_HOST missing in $ENV_FILE}"
: "${LETSENCRYPT_HOST:?LETSENCRYPT_HOST missing in $ENV_FILE}"
: "${VIRTUAL_PORT:=80}"
: "${LETSENCRYPT_EMAIL:=}"
printf -- '--build-arg=VIRTUAL_HOST=%s\n' "$VIRTUAL_HOST"
printf -- '--build-arg=VIRTUAL_PORT=%s\n' "$VIRTUAL_PORT"
printf -- '--build-arg=LETSENCRYPT_HOST=%s\n' "$LETSENCRYPT_HOST"
printf -- '--build-arg=LETSENCRYPT_EMAIL=%s\n' "$LETSENCRYPT_EMAIL"
