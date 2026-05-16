#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cleanup() {
  if [[ -n "${API_PID:-}" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
  fi
  if [[ -n "${CLIENT_PID:-}" ]] && kill -0 "$CLIENT_PID" 2>/dev/null; then
    kill "$CLIENT_PID" 2>/dev/null || true
  fi
}

trap cleanup EXIT INT TERM

cd "$ROOT_DIR"
npm run dev:api &
API_PID=$!

npm run dev --prefix client &
CLIENT_PID=$!

STATUS=0
while true; do
  if ! kill -0 "$API_PID" 2>/dev/null; then
    set +e
    wait "$API_PID"
    STATUS=$?
    set -e
    break
  fi

  if ! kill -0 "$CLIENT_PID" 2>/dev/null; then
    set +e
    wait "$CLIENT_PID"
    STATUS=$?
    set -e
    break
  fi

  sleep 1
done

exit "$STATUS"
