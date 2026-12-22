# Native self-hosting (no containers)

Use the existing [Quickstart](../README.md#-quickstart) for Docker/Podman on
Linux, macOS or Windows, and the [production installation](operations.md)
for internet-facing servers. Native mode provides a separate, local PostgreSQL
cluster and the application binary without a container engine. It is useful on
desktop machines, low-resource installations and Android/Termux.

| Platform | Recommended path |
| --- | --- |
| Linux | `./run.sh` (containers), or `./run-native.sh` (native PostgreSQL) |
| macOS | `./run.sh` with Docker Desktop, or native PostgreSQL |
| Windows | [`run.ps1` with Docker Desktop or an existing PostgreSQL server](windows-setup.md); WSL can use the Linux instructions |
| Linux VPS / home server | [Docker Compose or rootless Podman](operations.md) with TLS |
| Android ARM64 with Termux | Native setup below (experimental until tested on a physical device) |

Other operating systems/architectures are not claimed to be supported.

## Linux and macOS prerequisites

Install PostgreSQL 18 (including the server, `initdb`, `pg_ctl`, `psql`,
`createdb`, `pg_isready`, `pg_dump` and `pg_restore`), Git, OpenSSL, Bash,
Go at least the exact version specified by the `toolchain` line of
[`go.mod`](../go.mod), and the Node/npm versions in
[`web/package.json`](../web/package.json). Put the PostgreSQL binary directory
on PATH if your distribution or Homebrew does not already do so. Run as
a regular user, not root. Do not start a system-wide database for this runner.

## Android / Termux

Use an official [Termux distribution](https://github.com/termux/termux-app)
and an ARM64 Android device. Keep the repository and the database within
Termux's private home directory, not shared Android storage (which lacks the
necessary filesystem behavior). Do not use a rooted device or expose the
database.

In Termux:

```bash
pkg update
pkg upgrade
pkg install git golang nodejs-lts npm postgresql openssl
git clone https://github.com/maruf-pfc/trestle.git
cd trestle
go version
node --version
npm --version
bash run-native.sh
```

In Termux, use `bash run-native.sh` in place of `./run-native.sh` for the commands below.

The runner uses native packages rather than GNU/Linux downloads, because
Android has a different runtime. The package repositories may lag behind
the minimum patched Go toolchain or the Node/npm requirements. If the
runner rejects an old toolchain, update from the official Termux repository
when an appropriate version becomes available; do not bypass these security
or dependency checks. The lockfile contains Android ARM64 frontend bindings.
An Android build still needs verification on real hardware. If native builds
are not available for your device, use a separate Linux server instead.

## First launch and daily use

From the repository root:

```bash
./run-native.sh                 # Build, initialize, migrate and start
./run-native.sh serve           # Later: start an existing build without rebuilding
./run-native.sh status
./run-native.sh stop            # stop this instance's PostgreSQL
```

On first setup, follow the prompts to choose the operator account and
Workspace. The runner creates unique PostgreSQL credentials and a 256-bit
integration encryption key in its private configuration.
It binds both processes only to the device's loopback address. Open
**http://127.0.0.1:3000** in a browser on the same device. Keep the terminal
open, and use Ctrl-C to stop the app. Android may stop background processes
or suspend network access; do not treat this experimental local setup as
an always-on public server.

Instance data, configuration and compiled binary live in
`${XDG_DATA_HOME:-$HOME/.local/share}/trestle-native`. To choose different
ports or a separate instance, set these **before** first startup:

```bash
TRESTLE_NATIVE_DIR="$HOME/trestle-local" \
TRESTLE_NATIVE_DB_PORT=55433 \
TRESTLE_NATIVE_WEB_PORT=3001 \
./run-native.sh
```

Use the same instance directory for every later command. The ports are
persisted. If a port becomes unavailable, stop the instance and edit the
saved port values in its private `instance.env`; never point the runner at
another database. Stop the app before rebuilding or upgrading. Rebuild with
`./run-native.sh` after pulling a compatible release, then verify sign-in.

Operator commands use the saved private configuration:

```bash
./run-native.sh operator resetpassword
./run-native.sh operator adduser
```

## Backups and restore

Use PostgreSQL custom-format backups for full-instance recovery. Workspace
JSON snapshots are portable data exports, not full backups and not currently
round-trip imports. The backup command generates a new archive (never
overwrites a file), lists its contents as a basic format check, and preserves
database history. Test restoring it before relying on it.

```bash
./run-native.sh backup
./run-native.sh backup "$HOME/trestle-verified.dump"
```

Keep these sensitive dumps and PostgreSQL logs private. Separately protect
the matching `instance.env` and encryption key (not in the same database
backup), along with the release/commit identifier. If copying a backup off
Android, encrypt it first and avoid leaving private files in shared storage.

To rehearse recovery, stop the source app, then create a fresh, private
directory and **copy the matching configuration** from protected storage.
Choose different unused database/web ports by editing the copy. Do not copy
the PostgreSQL data directory. For example:

```bash
recovery="$HOME/trestle-recovery"
mkdir -m 700 "$recovery"
cp "$HOME/.local/share/trestle-native/instance.env" "$recovery/instance.env"
chmod 600 "$recovery/instance.env"
# Edit POSTGRES_PORT and WEB_PORT in the recovery copy.
TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh restore "$HOME/trestle-verified.dump"
TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh
```

The restore command accepts only a trusted custom-format dump, refuses to
overwrite an existing Trestle database, and restores within a transaction.
PostgreSQL dumps can contain executable database objects: never restore an
untrusted dump. If a restore fails, keep the source untouched and retry in
another fresh recovery directory. Use the release that created the backup,
verify data and sign-in, then follow normal upgrade procedures.

For key rotation, see [credential protection](operations.md#protect-integration-credentials).

## Troubleshooting

- Missing command: install the platform-native prerequisite. The script
  deliberately does not install Docker, use sudo, or silently fetch a different
  architecture's binaries.
- Port in use: stop the other process or select unused ports.
- Failed database startup: inspect the instance's private `postgres.log`.
  Never delete a database directory to fix startup.
- Stale `.operation-lock` after forced termination: verify no setup, backup,
  restore, or operator command is still running, then remove only the empty
  lock directory using `rmdir`.
- On Termux, package versions or native npm bindings may lag. The supported
  fallback is to host on a verified desktop/server and use Android's browser.

Contributors can run `bash tests/native-hosting.sh` with the native prerequisites
for a disposable real-PostgreSQL setup/backup/recovery smoke test.

Native hosting is intentionally local, not a public TLS deployment. For a
public/shared instance, use the existing production deployment with HTTPS.
