#!/bin/sh
set -eu

# Populate htpasswd file from the Secrets Manager HTPASSWD environment variable when set
if [ -n "${HTPASSWD:-}" ]; then
  printf '%s\n' "$HTPASSWD" > /verdaccio/conf/htpasswd
fi

# Start Verdaccio (matches upstream verdaccio/verdaccio:6 entrypoint/CMD)
exec verdaccio \
  --config /verdaccio/conf/config.yaml \
  --listen "${VERDACCIO_PROTOCOL:-http}://${VERDACCIO_ADDRESS:-0.0.0.0}:${VERDACCIO_PORT:-4873}" \
  "$@"
