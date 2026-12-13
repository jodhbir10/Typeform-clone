#!/usr/bin/env bash
# Run after both installs and a production frontend build, from the repository root.
set -euo pipefail
RAILWAY_VOLUME_MOUNT_PATH="$(mktemp -d)"
export RAILWAY_VOLUME_MOUNT_PATH
export FRONTEND_URL=http://localhost:3000
export SIGNING_SECRET="$(backend/.venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(32))')"
export PORT=8000
export PATH="$PWD/backend/.venv/bin:$PATH"
cleanup() {
  if [[ -n ${api:-} ]]; then kill "$api" 2>/dev/null || true; fi
  if [[ -n ${web:-} ]]; then kill "$web" 2>/dev/null || true; fi
  rm -rf "$RAILWAY_VOLUME_MOUNT_PATH"
}
trap cleanup EXIT
wait_ready() {
  for attempt in {1..40}; do
    kill -0 "$1" || return 1
    if curl -fs "$2" >/dev/null; then return 0; fi
    sleep 1
  done
  echo "Timed out waiting for $2" >&2
  return 1
}
start_api() {
  (cd backend && exec sh start.sh) &
  api=$!
  wait_ready "$api" http://127.0.0.1:8000/api/v1/health
}
start_api
(cd frontend && exec node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000) &
web=$!
wait_ready "$web" http://127.0.0.1:3000
(cd frontend && npm run test:e2e)

# The keyboard test saves Asha's response. Compare the actual API record across boots.
forms=http://127.0.0.1:8000/api/v1/creator/forms
id=$(curl -fsS "$forms?search=Public%20survey" | python -c 'import json, sys; print(json.load(sys.stdin)["items"][0]["id"])')
curl -fsS "$forms/$id/responses" > "$RAILWAY_VOLUME_MOUNT_PATH/before.json"
grep -q Asha "$RAILWAY_VOLUME_MOUNT_PATH/before.json"
kill "$api"
wait "$api" || true
unset api
start_api
curl -fsS "$forms/$id/responses" | cmp "$RAILWAY_VOLUME_MOUNT_PATH/before.json" -
echo "Saved response survived the API restart."
