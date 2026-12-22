# Windows installation and recovery

Trestle's PowerShell runner supports Windows PowerShell 5.1 and PowerShell 7.
Use your regular Windows account for day-to-day operation. Go and Node can be
installed into the checkout's private `.tools` directory. Windows host
virtualization and Docker Desktop installation are separate prerequisites.

## New or existing checkout

For a new checkout of the patched fork release:

```powershell
git clone --branch v0.3.1 --depth 1 https://github.com/maruf-pfc/trestle.git
if ($LASTEXITCODE -eq 0) { Set-Location trestle; .\run.ps1 }
```

For an existing checkout:

```powershell
Set-Location "$HOME\trestle"
git status
git pull --ff-only
if ($LASTEXITCODE -eq 0) { .\run.ps1 }
```

Review changes before pulling; if your checkout is pinned to an old tag, or
its remote has not received this patch, clone the fork into a new directory
instead. Do not delete an existing checkout, its `.env`, or database volumes
to fix a clone error. Run `.\run.ps1 help` for available commands.

## Docker Desktop installation fails (including installer exit 5)

The installer is controlled by Docker and WinGet. Administrator mode alone
does not guarantee installation succeeds. The previous launcher incorrectly
reported a successful Docker installation after a failed WinGet command.

1. Check the WinGet installer log using `winget --open-logs`. Review the
   reported installer error; exit 5 frequently indicates access denied,
   but the log is needed to establish the actual cause.
2. Verify [Docker Desktop's system requirements](https://docs.docker.com/desktop/setup/install/windows-install/),
   including CPU virtualization and a supported Windows version. For the
   WSL 2 backend, check `wsl --status` and run `wsl --update`. If missing,
   follow [Microsoft's WSL installation instructions](https://learn.microsoft.com/windows/wsl/install).
   Restart only if Windows or the installer asks.
3. If WinGet still fails, download the official Docker Desktop installer
   from Docker's installation page. Run it from your normal Windows
   account and select per-user installation (no administrator privileges
   required) and WSL 2 if supported. Do not weaken filesystem permissions,
   disable security software or delete Docker data.
4. Start Docker Desktop from the Start menu, complete its first-time
   prompts (including license terms), and select Linux containers.
5. Open a fresh PowerShell and verify:

```powershell
docker info
docker compose version
```

If both work, rerun `.\run.ps1`. The runner discovers the usual per-user
and all-users Docker locations, preserves portable Go/Node PATH entries,
and avoids reinstalling existing Docker Desktop. A ready Podman with
Compose is also supported; run `podman machine start` if its Windows VM
is already initialized but stopped.

## Without Docker: existing PostgreSQL

If you cannot use Docker, install or otherwise provision a PostgreSQL server
compatible with the application (PostgreSQL 18 is the tested version).
Use a dedicated database and non-superuser role with ownership of that
database/schema. Back up any existing data before running migrations.

Set the database connection URL in the checkout's private `.env` file.
For example, substitute the real dedicated database, user and URL-encoded
password in the following configuration (never commit this file):

```dotenv
DATABASE_URL=postgres://trestle:REPLACE_WITH_URL_ENCODED_PASSWORD@127.0.0.1:5432/trestle
```

Then run:

```powershell
.\run.ps1 -ExternalDatabase
```

A session-only `$env:DATABASE_URL` is also accepted when `.env` does not
contain the setting. The runner does not install a container engine,
create/stop a PostgreSQL server, or rotate its password in this mode.
It remembers the external database choice in `.env` so subsequent launches
do not silently switch databases. Supply the session URL again if it
was not saved. Migrations verify the actual database connection. The app
binds to loopback for local development; use the production deployment
guide for internet-facing instances.

After a successful bootstrap, open the local URL printed by the runner;
the generated initial operator password is printed only after creation.
Press Ctrl+C to stop Trestle. In external mode stop/manage PostgreSQL
separately. WSL and the Linux runner are another supported setup route.
