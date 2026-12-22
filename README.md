<div align="center">

# Trestle

**Projects, tasks, time and knowledge together — on infrastructure you control.**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?style=flat-square&logo=go)](https://go.dev)
[![Svelte Version](https://img.shields.io/badge/Svelte-5.57+-FF3E00?style=flat-square&logo=svelte)](https://svelte.dev)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg?style=flat-square)](LICENSE)
[![Docker Hub](https://img.shields.io/badge/Docker_Hub-marufsarker%2Ftrestle-2496ED?style=flat-square&logo=docker&logoColor=white)](https://hub.docker.com/r/marufsarker/trestle)
[![Docs Live](https://img.shields.io/badge/Docs-tresstle.vercel.app-000000?style=flat-square&logo=vercel&logoColor=white)](https://tresstle.vercel.app)

[Features](#features) · [Quickstart](#quickstart) · [Production deployment](#production-deployment) · [Configuration](#configuration) · [Documentation](https://tresstle.vercel.app) · [Release notes](https://tresstle.vercel.app/#release-notes)

---

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="docs-site/public/assets/product/board-light.webp" />
    <img src="docs-site/public/assets/product/board-dark.webp" alt="Trestle project board with an example website launch workflow" width="100%" />
  </picture>
</p>

</div>

> For current feature scope and design constraints, see [Product](PRODUCT.md) and [Phase 0 gap analysis](docs/phase-0-gap-analysis.md).

## Overview

Trestle is an open-source, self-hosted workspace for independent developers, creators and teams. Keep the same task identity across project planning, lists, boards, time records and links.

The Go (`net/http`) backend embeds a Svelte 5 frontend in a single application binary. A PostgreSQL database is required at runtime; Node.js is only needed to build the frontend. Core work stays on your instance, with no external CDN or SaaS account required.

---

## Features

- **Workspaces and roles:** Isolated Workspaces with Owner, Admin, Member and Guest access. Owners and Admins have whole-workspace access; Members and Guests can be granted whole-workspace access or only selected projects. Guests can view and comment, but cannot edit tasks. Invitation links are not implemented.
- **Projects and tasks:** Human-readable task keys, priorities, due dates, Markdown descriptions, labels, subtasks, assignees and dependency links.
- **List and Kanban views:** Switch between task lists and workflow boards. Move work using drag-and-drop or the status control, with completion calculated from real tasks.
- **Planning:** Milestones, goals, objectives, key results, cycles and modules linked to work. Full Gantt scheduling and a task calendar remain planned.
- **Time tracking:** Server-backed start, pause and resume, manual time logs, time reports and CSV export.
- **Diagrams and whiteboards:** Shapes, connectors, freehand drawing, undo/redo, Trestle-format import/export and SVG/PNG export.
- **Documents and knowledge:** Nested Markdown documents, tags, backlinks, revisions, archive/restore, Markdown import/export and the knowledge graph.
- **Chat integrations:** Telegram (including forum topics), Discord and Slack notifications, with optional AES-256-GCM protection for saved credentials.
- **Data ownership:** Project and Workspace JSON snapshots, PostgreSQL backups and isolated restore. General workspace JSON/CSV import is not implemented.
- **Accessibility and themes:** Responsive layouts, light/dark themes, accent presets, keyboard navigation and touch controls. Formal WCAG conformance is not claimed.

---

## Quickstart

Use the runner for local development or personal hosting. The runner checks prerequisites and ports, launches PostgreSQL, applies migrations, and bootstraps the first account. Clone the appropriate source: the official project is Blackstart Labs; v0.4.0 is the release documented here; check availability in the [maruf-pfc fork](https://github.com/maruf-pfc/trestle/releases/tag/v0.4.0). The fork source/binary release is separate from the official container release.

### Linux / macOS / WSL
```bash
git clone https://github.com/blackstart-labs/trestle.git && cd trestle && ./run.sh
```

For the exact fork release referenced by this documentation, check out its tag
instead of the official repository:

```bash
git clone --branch v0.4.0 --depth 1 https://github.com/maruf-pfc/trestle.git
cd trestle
```

### Native PostgreSQL / Android (Termux)

Run `./run-native.sh` on Linux or macOS without containers after installing the
native prerequisites. Android ARM64/Termux support is experimental; see the
[platform-specific setup and recovery guide](docs/native-hosting.md).

### Windows (PowerShell)

Use PowerShell as your normal Windows user. Docker Desktop for Linux containers
can use WSL 2; see [Docker's Windows requirements and installation modes](https://docs.docker.com/desktop/setup/install/windows-install/).
The runner reuses a ready Docker/Podman engine or opens the Docker Desktop
installer if neither is installed.

For a **new checkout** of the patched fork release:

```powershell
git clone --branch v0.4.0 --depth 1 https://github.com/maruf-pfc/trestle.git
if ($LASTEXITCODE -eq 0) { Set-Location trestle; .\run.ps1 }
```

For an **existing checkout**, don't clone again. Review local changes with
`git status` and update the checkout from its remote using `git pull --ff-only`.
Run `.\run.ps1` from the checkout. For an upstream checkout awaiting the patch,
use a separate directory for the fork release instead of overwriting local files.

If Docker Desktop installation fails, the runner reports the WinGet exit code
and does not claim installation succeeded. See [Windows troubleshooting and
Docker-free setup](docs/windows-setup.md), including the `-ExternalDatabase`
option for an existing PostgreSQL server.

Access the app at **`http://127.0.0.1:3000`** with the credentials supplied during setup, or the random password printed on first successful bootstrap. Later launches do not print a password.

Stop the local stack with `./run.sh stop` (or `.\run.ps1 stop` on Windows). For native mode, use `./run-native.sh stop`.

When published, the [v0.4.0 fork release](https://github.com/maruf-pfc/trestle/releases/tag/v0.4.0) also provides a checksummed Linux AMD64 application binary and source archives. It requires PostgreSQL; see the [installation guide](https://tresstle.vercel.app/#self-hosting).

---

## Production Deployment

For an official Linux container deployment, first check the [official releases](https://github.com/blackstart-labs/trestle/releases). Run the following only when a release contains the installer and verified deployment bundle:

```bash
installer=$(curl -fsSL --proto '=https' --proto-redir '=https' https://github.com/blackstart-labs/trestle/releases/latest/download/trestle-install.sh) && bash -c "$installer"
```

If a bundle is not published yet, follow [build and operate from source](docs/operations.md#build-and-operate-from-source). A fork source/binary release does not publish a Docker Hub image.

The installer verifies the deployment bundle, pulls the release image by
digest, and prompts for the first user and Workspace. Set up an HTTPS reverse
proxy before signing in, or set `TRESTLE_DOMAIN` to use the bundled Caddy
proxy. For rootless Podman, use
`TRESTLE_RUNTIME=podman bash -c "$installer"` in the same command. See
[Operations & Deployment](docs/operations.md) for Quadlet prerequisites,
proxy setup, backups, and upgrades on AMD64, ARM64, and RISC-V.

**Upgrading an existing deployment?** Inspect the running PostgreSQL container's
actual data mount and verify a logical backup before recreating it. Older README
examples mounted PostgreSQL 18 at `/var/lib/postgresql/data`, while the upstream
image stores its data under `/var/lib/postgresql/18/docker` by default.

Then set `TRESTLE_IMAGE_TAG` in `.env` and drop the `build:` key from your
Compose file, or keep building on the server itself. If using a prebuilt Hub image, pin its verified release tag or digest; do not assume
`marufsarker/trestle:latest` contains v0.3.0.

See [docs/operations.md](docs/operations.md) for the full environment table,
health probes, backups and troubleshooting.

---

## Configuration

Configure Trestle via environment variables:

| Setting | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | *Required* | PostgreSQL connection URL (`postgres://user:pass@host:5432/db`). |
| `TRESTLE_BIND_ADDR` | `127.0.0.1:3000` | Socket address and port to bind the HTTP server. |
| `TRESTLE_MAX_DB_CONNECTIONS` | `5` | Maximum active database connections (range: 1–32). |
| `TRESTLE_DB_TIMEOUT_MS` | `2000` | Database pool query timeout in milliseconds. |
| `TRESTLE_DEV_MODE` | `false` | When `true`, relaxes `Secure` cookie flag for loopback HTTP testing only. |
| `TRESTLE_INTEGRATION_KEY` | *Unset (legacy compatibility)* | Standard base64 of 32 random bytes. Encrypts saved provider credentials. [Enable and rotate safely](docs/operations.md#protect-integration-credentials). |
| `SESSION_TTL_HOURS` | `336` | Absolute session lifetime in hours (1–8760); the idle limit stays 12 hours. |

---

## Operator CLI

The static binary provides operator CLI commands:

```bash
./trestle migrate        # Apply database schema migrations
./trestle protectintegrations # Encrypt existing provider credentials or rotate their key
./trestle bootstrap      # Run initial admin account setup
./trestle adduser        # Provision a new user with a workspace role
./trestle resetpassword  # Securely reset a user's password
./trestle disableuser    # Deactivate a user account
./trestle enableuser     # Re-enable a user account
```

---

## Documentation

Visit **[tresstle.vercel.app](https://tresstle.vercel.app)** for actual product previews, searchable documentation (Ctrl/Command+K), and step-by-step guides.

- **[First steps](https://tresstle.vercel.app/#quickstart-guide)** — Set up your first Workspace and Project.
- **[Installation](https://tresstle.vercel.app/#self-hosting)** — Choose container, native or production hosting.
- **[Native hosting and Termux](docs/native-hosting.md)** — Docker-free setup and local database operations.
- **[Integration security](https://tresstle.vercel.app/#integrations)** — Protect provider credentials and rotate keys.
- **[Backup and recovery](https://tresstle.vercel.app/#backups)** — Recover a complete instance with PostgreSQL.
- **[Release notes](https://tresstle.vercel.app/#release-notes)** — What's new and what to check before upgrading.

Developer and operator reference:

- **[Architecture & Design](docs/architecture.md)** — Monolith structure, boundaries, and data flow.
- **[REST API Reference](docs/api.md)** — Complete endpoint specifications, CSRF defense, and envelopes.
- **[Database Schema](docs/database.md)** — PostgreSQL tables, indices, and migration lifecycles.
- **[Boards: Diagrams & Whiteboards](docs/boards.md)** — Visual editing, Grid/List layouts, vector export, and architecture.
- **[Documents & Knowledge Base](docs/documents.md)** — Trilium-inspired 3-pane note hierarchy, backlinks, and markdown editor.
- **[Operations & Backups](docs/operations.md)** — Reverse proxies (Caddy, Nginx), backups, and recovery.
- **[Design System & Tokens](docs/design/design-tokens.md)** — Semantic tokens, motion curves, and accessibility.

---

## Star History

<a href="https://www.star-history.com/?repos=blackstart-labs%2Ftrestle&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=blackstart-labs/trestle&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=blackstart-labs/trestle&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=blackstart-labs/trestle&type=date&legend=top-left" />
 </picture>
</a>

---

## License

Trestle is licensed under the [GNU Affero General Public License v3 (AGPL-3.0)](LICENSE).
