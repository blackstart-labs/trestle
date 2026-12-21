<div align="center">

# Trestle

**An open-source, self-hosted productivity platform unifying projects, workflows, task tracking, and knowledge management in a single lightweight binary.**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?style=flat-square&logo=go)](https://go.dev)
[![Svelte Version](https://img.shields.io/badge/Svelte-5.57+-FF3E00?style=flat-square&logo=svelte)](https://svelte.dev)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg?style=flat-square)](LICENSE)
[![Docker Hub](https://img.shields.io/badge/Docker_Hub-marufsarker%2Ftrestle-2496ED?style=flat-square&logo=docker&logoColor=white)](https://hub.docker.com/r/marufsarker/trestle)
[![Docs Live](https://img.shields.io/badge/Docs-tresstle.vercel.app-000000?style=flat-square&logo=vercel&logoColor=white)](https://tresstle.vercel.app)

[Features](#-features) • [Quickstart](#-quickstart) • [Production Deployment](#-production-deployment) • [Configuration](#-configuration) • [Documentation](https://tresstle.vercel.app) • [Star History](#star-history)

---

<p align="center">
  <img src="assets/demo.png" alt="Trestle Application Interface" width="100%" />
</p>

</div>

> For current feature scope and design constraints, see [Product](PRODUCT.md) and [Phase 0 gap analysis](docs/phase-0-gap-analysis.md).

## 📌 Overview

**Trestle** is built for developers, indie creators, and teams who want complete data ownership over their everyday work without SaaS bloat or telemetry.

It couples a high-performance **Go (`net/http`) backend** with a reactive **Svelte 5 SPA frontend**, compiled into a **single static binary** via `go:embed`. At runtime, it only requires a PostgreSQL database — zero Node.js runtime, zero CDN dependencies, and strict Content Security Policy.

---

## ✨ Features

- **🏢 Multi-Tenant Workspaces:** Isolated workspaces with role-based permissions (`Owner`, `Admin`, `Member`), custom workflow pipelines, and seamless switching.
- **📋 Canonical Projects & Tasks:** Atomic project-scoped keys (`API-1`, `WEB-42`), custom priorities, due dates, estimates, and Markdown task descriptions.
- **🔄 Dual Views (List & Kanban):** Switch instantly between high-density tabular list views and visual drag-and-drop Kanban boards with inline status editing.
- **📐 Visual Diagrams & Whiteboards:** Full-featured diagramming and infinite whiteboard sketching tools with vector shapes, sticky notes, connectors, freehand drawing, full import/export (.diagram.xml, .whiteboard.json), always-accessible properties palette, and Grid/List workspace views with last modified recency.
- **📚 Hierarchical Documents & Knowledge Base:** Trilium-inspired 3-pane note system featuring a nested document tree, parent-child inheritance, bi-directional backlinks (`[[id|title]]`), live markdown reader/editor, attributes inspector, revision history, and child-safe tree deletion.
- **⏱️ Live Task Time Tracking & Pause:** Persistent live stopwatch that survives browser restarts, start/pause/resume states, timesheet reporting, and project workload aggregations.
- **🗺️ Milestone Roadmaps & Planning:** Milestones, completion rails, task dependencies, goals and project cycles. Full task calendar and Gantt scheduling are planned, not implemented.
- **🤖 Chat & Webhook Alerts:** Real-time task notification cards sent to Telegram (with forum topic ID support), Discord, and Slack.
- **📦 Data Portability & Safety:** JSON snapshots for workspaces and projects; PostgreSQL backups preserve complete database history. Permanent deletion with sub-tree safety and in-app modal confirmation.
- **🎨 Themeable & Accessible:** Dark and light modes with 5 accent presets, custom avatars, spring motion, and shared accessibility-oriented controls. Final WCAG conformance is not verified.

---

## 🚀 Quickstart

Run Trestle locally with a single command. The runner automatically verifies prerequisites, checks ports, launches PostgreSQL, applies migrations, provisions the admin account, and starts the app:

### Linux / macOS / WSL
```bash
git clone https://github.com/blackstart-labs/trestle.git && cd trestle && ./run.sh
```

### Native PostgreSQL / Android (Termux)

Run `./run-native.sh` on Linux or macOS without containers after installing the
native prerequisites. Android ARM64/Termux support is experimental; see the
[platform-specific setup and recovery guide](docs/native-hosting.md).

### Windows (PowerShell)
```powershell
git clone https://github.com/blackstart-labs/trestle.git; cd trestle; .\run.ps1
```

Access the app at **`http://127.0.0.1:3000`** with the credentials supplied during setup, or the random password printed on first successful bootstrap. Later launches do not print a password.

To stop the background database:
```bash
./run.sh stop
```

---

## 🌐 Production Deployment

On a Linux host with Docker Compose, install the latest published Trestle
release:

```bash
installer=$(curl -fsSL --proto '=https' --proto-redir '=https' https://github.com/blackstart-labs/trestle/releases/latest/download/trestle-install.sh) && bash -c "$installer"
```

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
Compose file, or keep building on the server itself. The prebuilt Hub image
`marufsarker/trestle:latest` is also usable.

See [docs/operations.md](docs/operations.md) for the full environment table,
health probes, backups and troubleshooting.

---

## ⚙️ Configuration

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

## 💻 Operator CLI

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

## 📚 Documentation

Visit the interactive user manual at **[tresstle.vercel.app](https://tresstle.vercel.app)** for in-depth walkthroughs, shortcuts (`⌘K`), and guides:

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

## 📄 License

Trestle is licensed under the [GNU Affero General Public License v3 (AGPL-3.0)](LICENSE).
