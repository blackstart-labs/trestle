#!/usr/bin/env bash
# Native, private PostgreSQL instance for Linux, macOS and Termux.
# Unlike run.sh, this never installs or starts a container runtime.
set -euo pipefail
umask 077

die() { printf 'Trestle: %s\n' "$*" >&2; exit 1; }
root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$root"
instance="${TRESTLE_NATIVE_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/trestle-native}"
[[ "$instance" = /* ]] || die "TRESTLE_NATIVE_DIR must be an absolute private directory."
[[ "$(id -u)" != 0 ]] || die "Run as a regular user, not root."
action="${1:-start}"
case "$action" in
    start|serve|stop|status|backup|restore|operator) ;;
    *) die "Usage: ./run-native.sh [start|serve|stop|status|backup [file.dump]|restore file.dump|operator command]" ;;
esac
case "$action" in
    backup) [[ $# -le 2 ]] || die "Usage: ./run-native.sh backup [file.dump]" ;;
    restore|operator) [[ $# -eq 2 ]] || die "Provide a backup file or operator command." ;;
    *) [[ $# -le 1 ]] || die "Unexpected argument." ;;
esac
for tool in pg_ctl initdb pg_isready createdb psql pg_dump pg_restore openssl; do
    command -v "$tool" >/dev/null || die "Missing $tool. See docs/native-hosting.md for prerequisites."
done
mkdir -p "$instance"
[[ ! -L "$instance" ]] || die "Use a real private instance directory, not a symlink."
chmod 700 "$instance"
instance="$(cd "$instance" && pwd -P)"
data="$instance/postgres"
config="$instance/instance.env"
binary="$instance/trestle"
log="$instance/postgres.log"
# Serialize setup and restore. Do not remove another process's lock.
lock="$instance/.operation-lock"
mkdir "$lock" 2>/dev/null || die "Another operation is running (or a stale lock remains). See the native hosting guide."
trap 'rmdir "$lock"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

valid_port() { [[ "$1" =~ ^[1-9][0-9]{3,4}$ ]] && ((10#$1 >= 1024 && 10#$1 <= 65535)); }
if [[ ! -e "$config" ]]; then
    [[ "$action" = start ]] || die "Initialize the instance with ./run-native.sh first."
    [[ ! -e "$data" ]] || die "Existing database without its configuration. Recover the original instance.env before starting."
    port="${TRESTLE_NATIVE_DB_PORT:-55432}"
    web_port="${TRESTLE_NATIVE_WEB_PORT:-3000}"
    valid_port "$port" && valid_port "$web_port" || die "Ports must be between 1024 and 65535."
    [[ "$port" != "$web_port" ]] || die "Database and application ports must differ."
    password="$(openssl rand -hex 32)"
    key="$(openssl rand -base64 32)"
    temporary="$(mktemp "$instance/env.XXXXXX")"
    printf 'POSTGRES_PORT=%s\nWEB_PORT=%s\nPOSTGRES_PASSWORD=%s\nTRESTLE_INTEGRATION_KEY=%s\n' "$port" "$web_port" "$password" "$key" > "$temporary"
    mv "$temporary" "$config"
fi
[[ -f "$config" && ! -L "$config" ]] || die "Instance configuration must be a regular file."
chmod 600 "$config"
# Parse only this runner's known settings. Never source a data/config file as code.
read_setting() {
    local result
    result="$(sed -n "s/^$1=//p" "$config")"
    [[ -n "$result" && "$result" != *$'\n'* ]] || die "Invalid or missing setting: $1"
    printf '%s' "$result"
}
port="$(read_setting POSTGRES_PORT)"
web_port="$(read_setting WEB_PORT)"
password="$(read_setting POSTGRES_PASSWORD)"
key="$(read_setting TRESTLE_INTEGRATION_KEY)"
valid_port "$port" && valid_port "$web_port" || die "Invalid saved ports."
[[ "$port" != "$web_port" && "$password" =~ ^[a-f0-9]{64}$ && "$key" =~ ^[A-Za-z0-9+/]{43}=$ ]] || die "Invalid instance configuration."
# App secrets must not be inherited by the database server.
unset DATABASE_URL TRESTLE_INTEGRATION_KEY
configure_app_env() {
    export DATABASE_URL="postgres://trestle:${password}@127.0.0.1:${port}/trestle?sslmode=disable"
    export TRESTLE_INTEGRATION_KEY="$key" TRESTLE_BIND_ADDR="127.0.0.1:$web_port" TRESTLE_DEV_MODE=true
    unset PGPASSWORD
    cd "$instance"
}
app() (
    configure_app_env
    exec "$binary" "$@"
)
# Don't inherit unrelated libpq defaults, and don't store password in command arguments.
unset PGSERVICE PGSERVICEFILE PGOPTIONS PGDATABASE PGHOST PGHOSTADDR PGPORT PGUSER PGSSLROOTCERT PGSSLCERT PGSSLKEY
export PGPASSWORD="$password" PGSSLMODE=disable PGCONNECT_TIMEOUT=5
db_args=(-h 127.0.0.1 -p "$port" -U trestle)
running() { pg_ctl -D "$data" status >/dev/null 2>&1; }
start_db() {
    if [[ ! -s "$data/PG_VERSION" ]]; then
        [[ ! -e "$data" ]] || die "Uninitialized/nonempty PostgreSQL directory. Inspect it; no data will be removed."
        pwfile="$(mktemp "$instance/pw.XXXXXX")"
        printf '%s\n' "$password" > "$pwfile"
        # initdb removes incomplete files on ordinary failure; retain configuration for retry.
        if ! initdb -D "$data" -U trestle -A scram-sha-256 --pwfile="$pwfile" --no-locale -E UTF8; then
            rm -f "$pwfile"
            die "PostgreSQL initialization failed."
        fi
        rm -f "$pwfile"
    fi
    if ! running; then
        if pg_isready -h 127.0.0.1 -p "$port" >/dev/null 2>&1; then
            die "Database port is already serving another instance. Choose another port before initialization."
        fi
        env -u PGPASSWORD -u TRESTLE_INTEGRATION_PREVIOUS_KEY -u TRESTLE_BOOTSTRAP_PASSWORD pg_ctl -D "$data" -l "$log" -w -t 30 -o "-h 127.0.0.1 -p $port -c unix_socket_directories=''" start || die "PostgreSQL failed to start; inspect $log."
    fi
    # Ensure the configured port reaches our own cluster, not a different database.
    actual="$(psql "${db_args[@]}" -d postgres -AtX -v ON_ERROR_STOP=1 -c 'SHOW data_directory;')" || die "Cannot authenticate with the saved database settings."
    [[ "$actual" = "$data" ]] || die "Database data directory mismatch. Refusing to write to another server."
}
database_exists() {
    local result
    result="$(psql "${db_args[@]}" -d postgres -AtX -v ON_ERROR_STOP=1 -c "SELECT 1 FROM pg_database WHERE datname='trestle';")" || die "Cannot inspect database."
    [[ "$result" = 1 ]]
}
case "$action" in
    stop)
        if running; then pg_ctl -D "$data" -w -m fast stop; else echo "PostgreSQL is stopped."; fi
        exit ;;
    status)
        if running; then pg_ctl -D "$data" status; else echo "PostgreSQL is stopped."; fi
        printf 'Application: http://127.0.0.1:%s\nInstance: %s\n' "$web_port" "$instance"
        exit ;;
    backup)
        [[ -s "$data/PG_VERSION" ]] || die "Database not initialized."
        start_db
        database_exists || die "The Trestle database does not exist."
        target="${2:-$instance/trestle-$(date -u +%Y%m%dT%H%M%SZ).dump}"
        [[ ! -e "$target" && ! -L "$target" ]] || die "Backup destination already exists."
        temp="$(mktemp "${target}.XXXXXX")"
        if ! pg_dump "${db_args[@]}" -d trestle -Fc -f "$temp" || ! pg_restore -l "$temp" >/dev/null; then
            rm -f "$temp"; die "Backup failed verification."
        fi
        # Link is atomic and does not overwrite an existing backup.
        if ! ln "$temp" "$target"; then rm -f "$temp"; die "Cannot place backup at destination."; fi
        rm -f "$temp"
        printf 'Backup saved: %s\nKeep instance.env (including encryption key) separately. Rehearse recovery.\n' "$target"
        exit ;;
    restore)
        [[ -f "$2" ]] || die "Backup file not found. Restore only a trusted dump."
        pg_restore -l "$2" >/dev/null || die "Expected a PostgreSQL custom-format dump."
        start_db
        # A restore always creates a new database; never overwrite live data.
        database_exists && die "Existing Trestle database. Restore into a NEW instance directory with the matching key (see guide)."
        createdb "${db_args[@]}" trestle
        if ! pg_restore "${db_args[@]}" --no-owner --exit-on-error --single-transaction -d trestle "$2"; then
            die "Restore failed. Empty recovery database retained for inspection; use a fresh recovery directory."
        fi
        echo "Recovery complete. Start with ./run-native.sh and verify the instance."
        exit ;;
    operator)
        case "$2" in
            bootstrap|adduser|resetpassword|disableuser|enableuser|grantoperator|revokeoperator|protectintegrations|migrate) ;;
            *) die "Unsupported operator command." ;;
        esac
        [[ -x "$binary" ]] || die "Build the application with ./run-native.sh first."
        start_db
        app "$2"
        exit ;;
esac

if [[ "$action" = serve ]]; then
    [[ -x "$binary" ]] || die "Build the application with ./run-native.sh first."
    start_db
    database_exists || die "Database not initialized."
    printf 'Trestle: http://127.0.0.1:%s\n' "$web_port"
    rmdir "$lock"
    trap - EXIT INT TERM
    configure_app_env
    exec "$binary"
fi

# Build using the installed platform-native toolchains. Do not download an
# incompatible GNU/Linux binary into Android, or silently downgrade Go.
for tool in go node npm; do command -v "$tool" >/dev/null || die "Missing $tool; see docs/native-hosting.md."; done
export GOTOOLCHAIN=local
required="$(sed -n 's/^toolchain go//p' go.mod)"
installed="$(go env GOVERSION)"
node -e 'const [a,b]=process.argv.slice(1).map(v=>v.replace(/^go/,"").split(".").map(Number)); if(a.length!==3||b.length!==3||a.some(n=>!Number.isInteger(n))||b.some(n=>!Number.isInteger(n))||(a[0]-b[0]||a[1]-b[1]||a[2]-b[2])<0) process.exit(1)' "$installed" "$required" ||
    die "Install Go $required or newer from your platform's package source."
node -e 'const [n,m]=process.argv.slice(1).map(v=>v.replace(/^v/,"").split(".").map(Number)); if(n[0]!==24||(n[1]<21)||m[0]!==11||m[1]<19) process.exit(1)' "$(node --version)" "$(npm --version)" ||
    die "The frontend requires Node 24.21+ (24.x) and npm 11.19+ (11.x)."
start_db
if ! database_exists; then createdb "${db_args[@]}" trestle; fi
if [[ ! -x web/node_modules/.bin/vite ]] ||
    ! cmp -s web/package-lock.json web/node_modules/.trestle-lock ||
    ! cmp -s web/package.json web/node_modules/.trestle-package; then
    npm ci --prefix web
    cp web/package-lock.json web/node_modules/.trestle-lock
    cp web/package.json web/node_modules/.trestle-package
fi
npm run build --prefix web
go build -trimpath -o "$binary.new" .
mv "$binary.new" "$binary"
app migrate
app bootstrap
printf 'Trestle: http://127.0.0.1:%s\nPress Ctrl-C to stop the app; use ./run-native.sh stop to stop PostgreSQL.\n' "$web_port"
# The app owns no setup lock once initialization completes.
rmdir "$lock"
trap - EXIT INT TERM
configure_app_env
exec "$binary"
