#!/usr/bin/env bash
# Hub worktree services: local Docker Postgres + Vite. Never reads sibling .env / Neon.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -n "${DATABASE_URL:-}" && "$DATABASE_URL" == *neon* ]]; then
  echo "hub-services: refusing Neon DATABASE_URL from environment" >&2
  unset DATABASE_URL
fi

# Never source main checkout secrets
if [[ -f /home/main/dev/postup/.env ]]; then
  :
fi
unset POSTGRES_PASSWORD_FILE || true

PORT="${PORT:-15000}"
HOST="${HOST:-127.0.0.1}"
ID="${AGENT_HUB_WORKTREE_ID:-$(basename "$ROOT")}"
HUB_PG_PORT="${HUB_PG_PORT:-$((25000 + PORT - 15000))}"
export HUB_PG_PORT PORT HOST
COMPOSE_PROJECT="postup-wt-${ID}"
URL="postgres://postup:postup@127.0.0.1:${HUB_PG_PORT}/postup"

if ! command -v docker >/dev/null 2>&1; then
  echo "hub-services: docker not found (system postgres fallback not wired)" >&2
  exit 1
fi

echo "hub-services: postgres on 127.0.0.1:${HUB_PG_PORT} project=${COMPOSE_PROJECT}"
docker compose -p "$COMPOSE_PROJECT" -f docker-compose.hub.yml up -d --wait

ENV_LOCAL="$ROOT/.env.local"
touch "$ENV_LOCAL"
python3 - "$ENV_LOCAL" "$PORT" "$HOST" "$URL" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
port, host, url = sys.argv[2], sys.argv[3], sys.argv[4]
keys = {
    "PORT": port,
    "HOST": host,
    "VITE_PORT": port,
    "DATABASE_URL": url,
    "HUB_PG_PORT": str(int(port) - 15000 + 25000),
}
prev = path.read_text() if path.exists() else ""
seen = set()
out_lines = []
for line in prev.splitlines():
    if not line.strip() or line.lstrip().startswith("#") or "=" not in line:
        out_lines.append(line)
        continue
    k = line.split("=", 1)[0].strip()
    if k in keys:
        out_lines.append(f'{k}={keys[k]}')
        seen.add(k)
    else:
        out_lines.append(line)
for k, v in keys.items():
    if k not in seen:
        out_lines.append(f"{k}={v}")
path.write_text("\n".join(out_lines).rstrip() + "\n")
PY

# Fill missing map and places keys from a host file outside every repo.
# Never source the main checkout .env (that file also has the prod DATABASE_URL).
# Never print the values. POSTUP_DEV_KEYS overrides the path.
KEYS_FILE="${POSTUP_DEV_KEYS:-$HOME/.agenthub/library/postup-dev-keys.env}"
python3 - "$ENV_LOCAL" "$KEYS_FILE" <<'PY'
import pathlib, stat, sys
env_path = pathlib.Path(sys.argv[1])
keys_path = pathlib.Path(sys.argv[2])
wanted = (
    "PUBLIC_MAPBOX_ACCESS_TOKEN",
    "MAPBOX_ACCESS_TOKEN",
    "GOOGLE_PLACES_API_KEY",
    "PUBLIC_GOOGLE_MAPS_BROWSER_KEY",
)
if not keys_path.is_file():
    print(f"hub-services: no dev keys file at {keys_path}; API keys left as they are", file=sys.stderr)
    sys.exit(0)
mode = keys_path.stat().st_mode
if mode & (stat.S_IRGRP | stat.S_IWGRP | stat.S_IXGRP | stat.S_IROTH | stat.S_IWOTH | stat.S_IXOTH):
    print(f"hub-services: {keys_path} is not mode 600", file=sys.stderr)

def parse(text):
    out = {}
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
            v = v[1:-1]
        out[k.strip()] = v
    return out

have = parse(env_path.read_text() if env_path.exists() else "")
src = parse(keys_path.read_text())
missing = [k for k in wanted if not have.get(k) and src.get(k)]
absent = [k for k in wanted if not have.get(k) and not src.get(k)]
if absent:
    print("hub-services: dev keys file has no value for " + ", ".join(absent), file=sys.stderr)
if not missing:
    sys.exit(0)
text = env_path.read_text() if env_path.exists() else ""
if text and not text.endswith("\n"):
    text += "\n"
for k in missing:
    text += f"{k}={src[k]}\n"
env_path.write_text(text)
print(f"hub-services: filled {len(missing)} API key(s) into .env.local")
PY

export DATABASE_URL="$URL"

# Empty test database only. Schema and seed stay on scripts/hub-test.sh.
node scripts/verify/ensure-test-db.mjs

if [[ ! -d node_modules ]]; then
  if command -v pnpm >/dev/null 2>&1; then
    pnpm install
  else
    npm install
  fi
fi

# No checked-in drizzle migrations — push schema to empty local DB.
# Use local bins (pnpm exec may fail on ignored esbuild builds).
./node_modules/.bin/drizzle-kit push --force \
  --dialect postgresql \
  --schema ./src/lib/server/db/schema.ts \
  --url "$DATABASE_URL"

if [[ "${FAKE_DATA:-1}" != "0" ]]; then
  echo "hub-services: seeding fake data (FAKE_DATA=0 to skip)"
  node scripts/seed-fake.mjs
fi

mkdir -p "$ROOT/.hub"
PIDFILE="$ROOT/.hub/vite.pid"
LOG="$ROOT/.hub/vite.log"
if [[ -f "$PIDFILE" ]] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
  echo "hub-services: vite already running pid=$(cat "$PIDFILE")"
else
  export HUB_VITE_HTTP=1
  # Mock sign-in so a hub can run the e2e suite. OAUTH_MOCK=0 turns it off.
  if [[ -z "${OAUTH_MOCK+x}" ]]; then
    export OAUTH_MOCK=1
  fi
  # martin matches the other hubs. adminmock is the safety e2e admin.
  if [[ -z "${ADMIN_USERNAMES+x}" ]]; then
    export ADMIN_USERNAMES=martin,adminmock
  fi
  nohup ./node_modules/.bin/vite dev --port "$PORT" --host "$HOST" --strictPort >"$LOG" 2>&1 &
  echo $! >"$PIDFILE"
  echo "hub-services: vite pid=$(cat "$PIDFILE") $HOST:$PORT"
fi

# Wait until something listens (HTTP or fail)
for i in $(seq 1 40); do
  if curl -sf -o /dev/null --max-time 1 "http://127.0.0.1:${PORT}/" || \
     curl -sk -o /dev/null --max-time 1 "https://127.0.0.1:${PORT}/"; then
    echo "hub-services: vite accepting on :${PORT}"
    exit 0
  fi
  sleep 0.5
done
echo "hub-services: vite started but not yet accepting (see $LOG)" >&2
tail -n 40 "$LOG" >&2 || true
exit 0
