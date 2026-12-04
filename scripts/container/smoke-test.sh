#!/bin/bash
# Smoke test of a built RCO image (CI, release.yml; or locally after
# scripts/container/build.sh). Runs each container as the runbook does:
# read-only, no capabilities, no privilege escalation.
#
#   scripts/container/smoke-test.sh rco:1.2.0
set -euo pipefail
cd "$(dirname "$0")/../.."

IMAGE="${1:?usage: smoke-test.sh <image>}"
ENGINE="${CONTAINER_ENGINE:-$(command -v podman >/dev/null 2>&1 && echo podman || echo docker)}"
PORT="${SMOKE_PORT:-18000}"
BASE="http://127.0.0.1:$PORT"
GOOD_SECRET="smoke-test-$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
COMMITTED_SECRET="$(sed -n 's/^TOKEN_SECRET=//p' .env)"
WORK="$(mktemp -d)"
NAME="rco-smoke-$$"
failures=0

pass() { echo "  ok   $1"; }
fail() { echo "  FAIL $1"; failures=$((failures + 1)); }
indent() { while IFS= read -r line; do echo "       $line"; done <<<"$1"; }
cleanup() {
  "$ENGINE" rm -f "$NAME" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

hardened=(--read-only --tmpfs /tmp --cap-drop=ALL --security-opt no-new-privileges)

# a fresh data directory holding copies of the repository databases
data_dir() {
  local dir="$WORK/$1"
  mkdir -p "$dir"
  cp db/RCO2.sqlite db/Security.sqlite "$dir/"
  chmod -R a+rwX "$dir"
  echo "$dir"
}

start() { # name, then run arguments
  "$ENGINE" rm -f "$NAME" >/dev/null 2>&1 || true
  "$ENGINE" run -d --name "$NAME" -p "$PORT:8000" "${hardened[@]}" "$@" "$IMAGE" >/dev/null
}

wait_up() {
  for _ in $(seq 1 60); do
    if curl -fsS -o /dev/null "$BASE/" 2>/dev/null; then return 0; fi
    if [[ "$("$ENGINE" inspect -f '{{.State.Running}}' "$NAME")" != true ]]; then
      return 1
    fi
    sleep 1
  done
  return 1
}

# expects the container to exit non-zero with a message matching $1
expect_refusal() {
  local pattern="$1"; shift
  local out status
  set +e
  out="$("$ENGINE" run --rm "${hardened[@]}" "$@" "$IMAGE" 2>&1)"
  status=$?
  set -e
  if [[ "$status" -ne 0 ]] && grep -q "Refusing to start" <<<"$out" &&
    grep -Eq "$pattern" <<<"$out" && ! grep -q "DEMO mode" <<<"$out"; then
    pass "refuses: $pattern"
  else
    fail "expected refusal matching '$pattern' (exit $status):"
    indent "$out"
  fi
}

login() { # username password -> HTTP status of the token request
  local jar="$WORK/cookies"
  rm -f "$jar"
  local check
  check="$(curl -s -o /dev/null -w '%{http_code}' -H 'content-type: application/json' \
    -d "{\"username\":\"$1\",\"password\":\"$2\"}" "$BASE/api/login")"
  [[ "$check" = 200 ]] || { echo "$check"; return; }
  curl -s -o /dev/null -w '%{http_code}' -c "$jar" -H 'content-type: application/json' \
    -d "{\"fields\":{\"username\":\"$1\",\"password\":\"$2\"}}" "$BASE/api/auth/token/obtain"
}

echo "Image"
user="$("$ENGINE" run --rm "$IMAGE" id -u)"
if [[ "$user" != 0 ]]; then pass "runs as non-root (uid $user)"; else fail "runs as root"; fi
if "$ENGINE" run --rm "$IMAGE" test -e /app/.env; then fail ".env is in the image"; else pass "no .env in the image"; fi
if "$ENGINE" run --rm "$IMAGE" sh -c 'ls /app/db/*.sqlite' >/dev/null 2>&1; then
  fail "databases in /app/db"
else
  pass "no databases in /app/db (demo copies only in /app/demo-db)"
fi

if "$ENGINE" image inspect "$IMAGE" | grep -q '"Healthcheck"'; then
  pass "has a HEALTHCHECK (docker image format)"
else
  fail "no HEALTHCHECK: podman drops it from OCI-format images"
fi

echo "Demo mode"
start
if wait_up; then pass "starts with no database configured"; else fail "demo start"; "$ENGINE" logs "$NAME"; fi
logs="$("$ENGINE" logs "$NAME" 2>&1)"
if grep -q "WARNING: RCO is running in DEMO mode" <<<"$logs"; then pass "logs the demo warning"; else fail "demo warning"; fi
if grep -q "Demo password: demo " <<<"$logs"; then pass "logs the demo password"; else fail "no demo password in the log"; fi
config="$(curl -fsS "$BASE/runtime-config.json")"
if grep -q '"instance":"demo"' <<<"$config"; then pass "runtime config says demo"; else fail "runtime config: $config"; fi
password="$(sed -n 's/.*"password":"\([^"]*\)".*/\1/p' <<<"$config")"
if [[ "$password" = demo ]] && grep -q '"usernames":\["demo","demo-user","demo-viewer"\]' <<<"$config"; then
  pass "runtime config shows the demo logins"
else
  fail "demo logins in runtime config: $config"
fi
status="$(login demo "$password")"
if [[ "$status" = 201 ]]; then pass "demo login with the shown password"; else fail "demo login ($status)"; fi
status="$(login demo 'not-the-password')"
if [[ "$status" != 201 ]]; then pass "wrong demo password refused"; else fail "wrong password accepted"; fi
bundle="$("$ENGINE" exec "$NAME" sh -c 'cat /app/dist/assets/*.js')"
if grep -q "DEMO DATA — not for operational use" <<<"$bundle"; then pass "client has the demo banner"; else fail "banner text missing"; fi
"$ENGINE" rm -f "$NAME" >/dev/null

start -e RCO_DEMO_PASSWORD=other-pass
if wait_up; then pass "starts with RCO_DEMO_PASSWORD"; else fail "demo start with a password"; fi
config="$(curl -fsS "$BASE/runtime-config.json")"
if grep -q '"password":"other-pass"' <<<"$config"; then pass "RCO_DEMO_PASSWORD is shown"; else fail "runtime config: $config"; fi
status="$(login demo other-pass)"
if [[ "$status" = 201 ]]; then pass "demo login with RCO_DEMO_PASSWORD"; else fail "demo login ($status)"; fi
status="$(login demo demo)"
if [[ "$status" != 201 ]]; then pass "default password refused when overridden"; else fail "default password accepted"; fi
"$ENGINE" rm -f "$NAME" >/dev/null

echo "Production mode"
prod="$(data_dir prod)"
expect_refusal 'TOKEN_SECRET is not set' -v "$prod:/data" -e RCO_DB_DIR=/data
expect_refusal 'published in the RCO repository' -v "$prod:/data" -e RCO_DB_DIR=/data \
  -e "TOKEN_SECRET=$COMMITTED_SECRET"
expect_refusal 'shorter than 32' -v "$prod:/data" -e RCO_DB_DIR=/data -e TOKEN_SECRET=short
start -v "$prod:/data" -e RCO_DB_DIR=/data -e RCO_REQUIRE_DATA=1 -e "TOKEN_SECRET=$GOOD_SECRET"
if wait_up; then pass "starts on a data directory"; else fail "production start"; "$ENGINE" logs "$NAME"; fi
logs="$("$ENGINE" logs "$NAME" 2>&1)"
if grep -q "Mode: production" <<<"$logs" && ! grep -q "DEMO" <<<"$logs"; then
  pass "logs production mode"
else
  fail "production log"
fi
config="$(curl -fsS "$BASE/runtime-config.json")"
if [[ "$config" = '{}' ]]; then pass "runtime config keeps the build defaults"; else fail "runtime config: $config"; fi
status="$(login demo demo)"
if [[ "$status" != 201 ]]; then pass "no demo logins in production"; else fail "demo login in production"; fi
"$ENGINE" rm -f "$NAME" >/dev/null

# demo colours on real data: the demo logins must still never be shown
start -v "$prod:/data" -e "TOKEN_SECRET=$GOOD_SECRET" -e RCO_INSTANCE=demo \
  -e RCO_DEMO_USERS=demo -e RCO_DEMO_PASSWORD=leaked
if wait_up; then pass "starts on a mounted /data without RCO_DB_DIR"; else fail "mounted /data start"; fi
logs="$("$ENGINE" logs "$NAME" 2>&1)"
if grep -q "WARNING: RCO_DB_DIR is not set" <<<"$logs"; then pass "warns that /data was inferred"; else fail "no inferred-mount warning"; fi
config="$(curl -fsS "$BASE/runtime-config.json")"
if [[ "$config" = '{"instance":"demo"}' ]]; then pass "no demo logins shown on real data"; else fail "runtime config: $config"; fi
"$ENGINE" rm -f "$NAME" >/dev/null

echo "Fail-safes (never demo)"
empty="$WORK/empty"; mkdir -p "$empty"; chmod a+rwx "$empty"
expect_refusal 'RCO2.sqlite not found' -v "$empty:/data" -e "TOKEN_SECRET=$GOOD_SECRET"
expect_refusal 'RCO2.sqlite not found' -v "$empty:/data" -e RCO_DB_DIR=/data -e "TOKEN_SECRET=$GOOD_SECRET"
expect_refusal 'RCO_REQUIRE_DATA' -e RCO_REQUIRE_DATA=1
expect_refusal 'together' -e RCO_DB=/data/RCO2.sqlite
wrong="$(data_dir wrong)"; cp "$wrong/Security.sqlite" "$wrong/RCO2.sqlite"
expect_refusal 'not an RCO' -v "$wrong:/data" -e RCO_DB_DIR=/data -e "TOKEN_SECRET=$GOOD_SECRET"
expect_refusal 'RCO_INSTANCE must be' -e RCO_INSTANCE=prod

echo "Database scripts"
scripts="$(data_dir scripts)"
out="$("$ENGINE" run --rm -v "$scripts:/data" -e RCO_DB_DIR=/data "$IMAGE" node db/Scripts/check-db.js RCO2.sqlite)"
if grep -q "Integrity:  ok" <<<"$out"; then pass "check-db.js on /data"; else fail "check-db.js: $out"; fi
out="$("$ENGINE" run --rm -v "$scripts:/data" -e RCO_DB_DIR=/data "$IMAGE" node db/Scripts/migrate.js)"
if grep -q "Done:" <<<"$out"; then pass "migrate.js on /data"; else fail "migrate.js: $out"; fi
# the bundled demo database already has every migration (also a unit test)
out="$("$ENGINE" run --rm "$IMAGE" sh -c \
  'cp /app/demo-db/*.sqlite /tmp/ && RCO_DB_DIR=/tmp node db/Scripts/check-db.js RCO2.sqlite')"
if grep -q "Integrity:  ok" <<<"$out"; then pass "check-db.js on the demo database"; else fail "demo check-db: $out"; fi
indent "$(sed -n '/ermission/,/^$/p' <<<"$out")"

echo
if [[ "$failures" -gt 0 ]]; then
  echo "$failures check(s) failed"
  exit 1
fi
echo "All checks passed"
