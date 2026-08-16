#!/bin/sh
set -eu
if [ -f /app/.env.runtime ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      ''|\#*) continue ;;
    esac
    key=${line%%=*}
    value=${line#*=}
    case "$key" in
      ''|*[!A-Za-z0-9_]*) continue ;;
    esac
    eval "is_set=\${$key+x}"
    if [ -z "${is_set}" ]; then
      export "$key=$value"
    fi
  done < /app/.env.runtime
fi
exec "$@"
