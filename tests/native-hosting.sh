#!/usr/bin/env bash
# Linux/macOS smoke test with real PostgreSQL and the installed frontend/Go tools.
# Uses only disposable directories and random loopback ports.
set -euo pipefail
umask 077
cd "$(dirname "${BASH_SOURCE[0]}")/.."
tmp="$(mktemp -d)"
export TRESTLE_NATIVE_DIR="$tmp/source"
recovery="$tmp/recovery"
app_pid=""
cleanup() {
    if [[ -n "$app_pid" ]]; then
        kill "$app_pid" 2>/dev/null || true
        wait "$app_pid" 2>/dev/null || true
    fi
    if [[ -f "$TRESTLE_NATIVE_DIR/instance.env" ]]; then ./run-native.sh stop || true; fi
    if [[ -f "$recovery/instance.env" ]]; then TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh stop || true; fi
    rm -rf "$tmp"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
free_port() {
    node -e 'const n=require("node:net");const s=n.createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})'
}
export TRESTLE_NATIVE_DB_PORT="$(free_port)" TRESTLE_NATIVE_WEB_PORT="$(free_port)"
recovery_db="$(free_port)"
recovery_web="$(free_port)"
if [[ "$(printf '%s\n' "$TRESTLE_NATIVE_DB_PORT" "$TRESTLE_NATIVE_WEB_PORT" "$recovery_db" "$recovery_web" | sort -u | wc -l | tr -d ' ')" != 4 ]]; then
    echo "Port collision during test setup; rerun." >&2; exit 1
fi
export TRESTLE_BOOTSTRAP_USERNAME=native-test TRESTLE_BOOTSTRAP_PASSWORD=temporary-test-only-password
export TRESTLE_ARGON2_M_COST=19456 TRESTLE_ARGON2_T_COST=1
wait_ready() {
    local port="$1" logfile="$2"
    for ((i=0; i<180; i++)); do
        if curl -fsS "http://127.0.0.1:$port/health/ready" >/dev/null 2>&1; then return; fi
        kill -0 "$app_pid" 2>/dev/null || break
        sleep 1
    done
    cat "$logfile" >&2
    echo "App readiness failed." >&2
    exit 1
}
sign_in() {
    local origin="http://127.0.0.1:$1"
    curl -fsS -H "Origin: $origin" -H 'Content-Type: application/json' \
        -d '{"username":"native-test","password":"temporary-test-only-password"}' "$origin/api/v1/session" >/dev/null
}
./run-native.sh >"$tmp/start.log" 2>&1 & app_pid=$!
wait_ready "$TRESTLE_NATIVE_WEB_PORT" "$tmp/start.log"
sign_in "$TRESTLE_NATIVE_WEB_PORT"
./run-native.sh status
./run-native.sh backup "$tmp/roundtrip.dump"
if ./run-native.sh backup "$tmp/roundtrip.dump"; then echo "Backup overwrote a file" >&2; exit 1; fi
if ./run-native.sh restore "$tmp/roundtrip.dump"; then echo "Restore overwrote live data" >&2; exit 1; fi
kill "$app_pid"; wait "$app_pid" || true; app_pid=""
mkdir -m 700 "$recovery"
cp "$TRESTLE_NATIVE_DIR/instance.env" "$recovery/instance.env"
# Portable sed: write a new file instead of using incompatible -i syntax.
sed "s/^POSTGRES_PORT=.*/POSTGRES_PORT=$recovery_db/;s/^WEB_PORT=.*/WEB_PORT=$recovery_web/" "$recovery/instance.env" >"$recovery/env.new"
mv "$recovery/env.new" "$recovery/instance.env"
TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh restore "$tmp/roundtrip.dump"
cp "$TRESTLE_NATIVE_DIR/trestle" "$recovery/trestle"
TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh serve >"$tmp/recovery.log" 2>&1 & app_pid=$!
wait_ready "$recovery_web" "$tmp/recovery.log"
sign_in "$recovery_web"
echo "Native hosting smoke test passed: setup, readiness, login, backup, overwrite guards, restore, recovered login."
