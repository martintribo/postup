#!/usr/bin/env bash
# Test hub for e2e, FLOW_REPLAY, and scripts/verify/drive.mjs.
# Same Postgres container as the browsing hub, database postup_test, Vite on PORT+1000.
# Never starts or stops the browsing Vite. Never prints secrets.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -f .env.local ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env.local
  set +a
fi

if [[ -n "${DATABASE_URL:-}" && "$DATABASE_URL" == *neon* ]]; then
  echo "hub-test: refusing Neon DATABASE_URL" >&2
  exit 1
fi

eval "$(node --input-type=module -e '
import { readHub } from "./scripts/verify/hub-env.mjs";
const h = readHub(process.cwd());
if (!Number.isInteger(h.testPort) || !Number.isInteger(h.pg)) process.exit(1);
process.stdout.write("TEST_PORT=" + h.testPort + "\nPG_PORT=" + h.pg + "\n");
')"

export PORT="$TEST_PORT"
export HOST=127.0.0.1
export DATABASE_URL="postgres://postup:postup@127.0.0.1:${PG_PORT}/postup_test"
export OAUTH_MOCK=1
if [[ -z "${ADMIN_USERNAMES:-}" ]]; then
  export ADMIN_USERNAMES=martin,adminmock
fi
export HUB_VITE_HTTP=1

if curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:${PORT}/api/session"; then
  echo "hub-test: already up on 127.0.0.1:${PORT} database postup_test"
  if [[ "${1:-}" == "--foreground" ]]; then
    while true; do sleep 3600; done
  fi
  exit 0
fi

if [[ ! -x ./node_modules/.bin/vite || ! -x ./node_modules/.bin/drizzle-kit ]]; then
  echo "hub-test: node_modules bins missing; run npm install in this worktree" >&2
  exit 1
fi

node scripts/verify/ensure-test-db.mjs

./node_modules/.bin/drizzle-kit push --force \
  --dialect postgresql \
  --schema ./src/lib/server/db/schema.ts \
  --url "$DATABASE_URL"

if [[ "${FAKE_DATA:-1}" != "0" ]]; then
  echo "hub-test: seeding postup_test (FAKE_DATA=0 to skip)"
  node scripts/seed-fake.mjs
fi

if [[ "${1:-}" == "--foreground" ]]; then
  echo "hub-test: vite foreground 127.0.0.1:${PORT} database postup_test"
  exec ./node_modules/.bin/vite dev --port "$PORT" --host 127.0.0.1 --strictPort
fi

mkdir -p "$ROOT/.hub"
PIDFILE="$ROOT/.hub/vite-test.pid"
LOG="$ROOT/.hub/vite-test.log"
if [[ -f "$PIDFILE" ]] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "hub-test: pid file is live but :${PORT} did not answer; see $LOG" >&2
  exit 1
fi

nohup ./node_modules/.bin/vite dev --port "$PORT" --host 127.0.0.1 --strictPort >"$LOG" 2>&1 &
echo $! >"$PIDFILE"
echo "hub-test: vite pid=$(cat "$PIDFILE") 127.0.0.1:${PORT} database postup_test"

for _ in $(seq 1 90); do
  if curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:${PORT}/api/session"; then
    echo "hub-test: vite accepting on :${PORT}"
    exit 0
  fi
  sleep 1
done
echo "hub-test: vite did not accept /api/session (see $LOG)" >&2
exit 1
