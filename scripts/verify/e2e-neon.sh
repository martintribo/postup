#!/usr/bin/env bash
# Playwright with the test server on drizzle-orm/neon-http, the driver Vercel uses, against the
# hub's local Postgres through the local Neon HTTP proxy. Extra args go to playwright test.
#
#   bash scripts/verify/e2e-neon.sh                 # full suite
#   bash scripts/verify/e2e-neon.sh e2e/home.test.ts
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
ENDPOINT_LINE="$(bash scripts/verify/neon-http-proxy.sh)"
export "${ENDPOINT_LINE?}"
export E2E_DB_DRIVER=neon-http

TEST_PORT="$(node --input-type=module -e 'import { readHub } from "./scripts/verify/hub-env.mjs"; process.stdout.write(String(readHub(process.cwd()).testPort));')"
if curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:${TEST_PORT}/api/session"; then
  echo "e2e-neon: a test server is already up on :${TEST_PORT}. Playwright would reuse it on whatever driver it has. Stop it first." >&2
  exit 1
fi

NAME="postup-wt-$(basename "$ROOT")-neonhttp"
# Count by time, not by line totals: the proxy's container log rotates during a long run.
since="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
status=0
npx playwright test --config=playwright.config.ts "$@" || status=$?
queries="$(docker logs --since "$since" "$NAME" 2>&1 | grep -c '"finished executing query"' || true)"
echo "e2e-neon: ${queries} queries went through the Neon HTTP proxy"
if [[ "$queries" -le 0 ]]; then
  echo "e2e-neon: no neon-http traffic, so this run did not test the hosted driver" >&2
  exit 1
fi

# Same data, both drivers: every table through the ORM and the raw SQL shapes, on what the run left.
PG_PORT="$(node --input-type=module -e 'import { readHub } from "./scripts/verify/hub-env.mjs"; process.stdout.write(String(readHub(process.cwd()).pg));')"
PARITY_DATABASE_URL="postgres://postup:postup@127.0.0.1:${PG_PORT}/postup_test" \
  npx vitest run --project server src/lib/server/db/driver-parity.spec.ts || status=$?
exit "$status"
