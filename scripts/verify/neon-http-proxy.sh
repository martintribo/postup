#!/usr/bin/env bash
# Local Neon HTTP proxy for this worktree's hub Postgres, so e2e can run the app on the same
# driver Vercel uses (drizzle-orm/neon-http). Runs Neon's own proxy in local postgres-auth mode
# (ghcr.io/timowilhelm/local-neon-http-proxy), on the hub's compose network, published on
# 127.0.0.1 only. Never points at Neon.
#
#   scripts/verify/neon-http-proxy.sh        # start (idempotent), prints the endpoint
#   scripts/verify/neon-http-proxy.sh stop
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
IMAGE="ghcr.io/timowilhelm/local-neon-http-proxy@sha256:cd2ae14edf2feafbc3330492de5c80506f77274c3bd013154cdef697bdeb768a"

eval "$(node --input-type=module -e '
import { readHub } from "./scripts/verify/hub-env.mjs";
const h = readHub(process.cwd());
process.stdout.write("PG_PORT=" + h.pg + "\nPROXY_PORT=" + (h.pg - 1000) + "\n");
')"
SLUG="$(basename "$ROOT")"
NAME="postup-wt-${SLUG}-neonhttp"
DB_CONTAINER="$(docker ps --filter "publish=${PG_PORT}" --format '{{.Names}}' | head -1)"

if [[ "${1:-}" == "stop" ]]; then
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  echo "neon-http-proxy: stopped"
  exit 0
fi

if [[ -z "$DB_CONTAINER" ]]; then
  echo "neon-http-proxy: no hub Postgres container publishes ${PG_PORT}" >&2
  exit 1
fi
NETWORK="$(docker inspect "$DB_CONTAINER" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}}{{end}}')"
SERVICE="$(docker inspect "$DB_CONTAINER" --format '{{index .Config.Labels "com.docker.compose.service"}}')"
SERVICE="${SERVICE:-db}"

# The proxy keeps a small control schema; give it its own database.
node --input-type=module -e "
import postgres from './node_modules/postgres/src/index.js';
const a = postgres('postgres://postup:postup@127.0.0.1:${PG_PORT}/postup', { max: 1, onnotice() {} });
const r = await a\`select 1 from pg_database where datname = 'neon_proxy_ctl'\`;
if (!r.length) await a.unsafe('CREATE DATABASE neon_proxy_ctl');
// The proxy authenticates on every HTTP query: two control-plane connections plus one password
// check, each a full SCRAM exchange. At the default 4096 iterations that is ~250 ms a query; at 1
// it is ~35 ms. Re-hash this hub's throwaway local password once. Same password, local only.
const [h] = await a\`select rolpassword like 'SCRAM-SHA-256\$1:%' as fast from pg_authid where rolname = 'postup'\`;
if (!h?.fast) {
	await a.begin(async (t) => {
		await t.unsafe('SET LOCAL scram_iterations = 1');
		await t.unsafe(\"ALTER ROLE postup PASSWORD 'postup'\");
	});
}
await a.end();
"

if [[ "$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null || true)" != "true" ]]; then
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --network "$NETWORK" -p "127.0.0.1:${PROXY_PORT}:4444" \
    -e "PG_CONNECTION_STRING=postgres://postup:postup@${SERVICE}:5432/neon_proxy_ctl" "$IMAGE" >/dev/null
fi

for _ in $(seq 1 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' -X POST "http://127.0.0.1:${PROXY_PORT}/sql" || true)"
  if [[ "$code" != "000" ]]; then
    echo "NEON_FETCH_ENDPOINT=http://127.0.0.1:${PROXY_PORT}/sql"
    exit 0
  fi
  sleep 1
done
echo "neon-http-proxy: proxy did not answer on 127.0.0.1:${PROXY_PORT}" >&2
exit 1
