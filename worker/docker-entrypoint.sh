#!/bin/sh
set -eu
if [ -f /app/.env.runtime ]; then
  set -a
  . /app/.env.runtime
  set +a
fi
exec "$@"
