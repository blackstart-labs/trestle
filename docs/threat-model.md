# Threat Model & Security Policy

This document defines Trestle's security architecture, trust boundaries, access control policies, and operational safeguards.

---

## 1. Trust Boundaries & Actors

```text
┌────────────────────────────────────────────────────────┐
│                   Untrusted Network                    │
│           (Callers, Web Browsers, Webhooks)            │
└───────────────────────────┬────────────────────────────┘
                            │ HTTPS / HTTP
┌───────────────────────────▼────────────────────────────┐
│                    Reverse Proxy                       │  Boundary: TLS termination,
│             (Nginx, Caddy, Cloudflare)                 │  rate-limiting, DDoS defense
└───────────────────────────┬────────────────────────────┘
                            │ Loopback / Private Network
┌───────────────────────────▼────────────────────────────┐
│                 Trestle Application                    │  Boundary: Auth, CSRF,
│                  (Go net/http Server)                  │  Tenant isolation, RBAC
└─────────────┬───────────────────────────┬──────────────┘
              │                           │
              │ SQL                       │ Outbound Webhooks (SSRF Guard)
┌─────────────▼───────────────┐ ┌─────────▼──────────────┐
│     PostgreSQL Database     │ │ External Services      │
│     (Workspaces, Tasks)     │ │ (Telegram, Discord...) │
└─────────────────────────────┘ └────────────────────────┘
```

### Actor Categories:
- **Host / Cluster Operator**: Controls binary, environment variables, PostgreSQL credentials, and filesystem. Has root authority over local data.
- **Instance operator**: Can change the public URL for notification links. The host CLI grants and revokes this permission. Workspace roles do not grant it. Trestle validates the URL and uses the stored value instead of request host or forwarding headers.
- The bundled Caddy proxy joins a dedicated ingress network shared with Trestle. It receives the configured hostname and has neither a PostgreSQL connection nor access to the app's environment file. Its administration endpoint is disabled.
- **Workspace Owner**: Has full administrative authority over a workspace, including member management and ownership transfer. Billing is not implemented.
- **Workspace Admin**: Can manage projects, members, and project integrations, but cannot remove/demote the owner or transfer ownership.
- **Workspace Member / Contributor**: Can view and create tasks, participate in discussions, update assigned work, and view projects in their workspace.
- **Workspace Guest / Viewer**: Reader who may participate in task comments within their access scope.
- **Untrusted Caller**: Any unauthenticated network client submitting HTTP requests to the public listener.

---

## 2. Authentication & Identity Policy

### Credential Handling
- **Usernames**: 3–64 ASCII alphanumeric characters plus `.`, `_`, and `-`. Stored and matched case-insensitively using lowercase canonicalization.
- **Argon2id Hashing**: Passwords are never stored in plaintext. They are salted with unique cryptographic randomness and hashed using Argon2id (`time=2`, `memory=64MB`, `threads=1` by default).
- **Timing Leak Prevention**: Login verification uses constant-time comparison. When an unknown username is supplied, a dummy verification pass is executed to ensure equivalent response latency.

### Sessions
- **Opaque Session Tokens**: Cryptographically secure 256-bit random tokens stored as SHA-256 digests in PostgreSQL (`sessions` table).
- **Cookie Flags**: `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` (in TLS production environments).
- **Session Lifespan**:
  - Idle timeout: 12 hours of inactivity.
  - Absolute timeout: Configured via `SESSION_TTL_HOURS` (default 14 days).
- **Revocation**:
  - Logout revokes the current session immediately.
  - Password change or operator reset revokes all active sessions for that account.

### CSRF Protection
- State-changing operations (`POST`, `PUT`, `PATCH`, `DELETE`) require an `X-CSRF-Token` HTTP header validated against the authenticated session; the browser reads its token from the `trestle-csrf` cookie.
- Validated via constant-time string comparison (`subtle.ConstantTimeCompare`) before routing to handlers.

---

## 3. Permissions & RBAC Matrix

Roles define actions; access scope defines resources. Owners and admins always have whole-workspace access. Members and guests can have whole-workspace access or explicit project grants. The matrix below applies only to resources visible within the effective scope; project-only members cannot access workspace-wide content, reporting, member management or settings.

| Operation | Workspace Owner | Workspace Admin | Workspace Member | Workspace Guest |
| --- | :---: | :---: | :---: | :---: |
| Transfer workspace ownership | **Yes** (Owner only) | No | No | No |
| Delete workspace | Not implemented | Not implemented | Not implemented | Not implemented |
| Update member access scope | **Yes** | **Yes** (cannot edit owner) | No | No |
| Add / remove workspace members | **Yes** | **Yes** (cannot demote owner) | No | No |
| Create / archive projects | **Yes** | **Yes** | No | No |
| Configure project integrations | **Yes** | **Yes** | No | No |
| Manage custom statuses | **Yes** | **Yes** | No | No |
| Manage milestones | **Yes** | **Yes** | **Yes** | No |
| Create / edit tasks | **Yes** | **Yes** | **Yes** | No |
| View tasks & project contents | **Yes** | **Yes** | **Yes** | Within scope |
| Add comments | **Yes** | **Yes** | **Yes** | Within scope |
| Delete own comments | **Yes** | **Yes** | **Yes** | **Yes** |
| Delete any comment | **Yes** | **Yes** | No | No |
| Revoke own sessions | **Yes** | **Yes** | **Yes** | **Yes** |

---

## 4. Tenant Isolation Invariants

1. **Workspace Scoping**: Every database lookup, insertion, update, and deletion is constrained by `workspace_id`.
2. **Concealed 404s**: Probing IDs from another tenant returns `404 Not Found`, identical to non-existent IDs. `403 Forbidden` is only used when the resource's existence within the user's workspace is known but the action exceeds role permissions.
3. **Project Grant Isolation**: Authenticated workspace routes check current membership and explicit project grants server-side. Restricted listings/search are filtered, new assignments require eligible project membership, cross-project dependencies cannot expose inaccessible tasks (legacy dependency activity without a project identifier is hidden for restricted members), and timer actions recheck access. Composite foreign keys prevent grants crossing workspace boundaries. Revoking project access discards unlogged active timers without deleting historical work.
4. **Task Key Uniqueness**: Sequential task numbering (`project.task_counter`) is updated atomically in transactions, scoped strictly to the parent project.

---

## 5. Webhook Security & SSRF Protection

Trestle allows projects to dispatch notifications to Discord, Slack, and Telegram:
- **SSRF Mitigation**: Webhook URLs are strictly validated:
  - Scheme must be `https://`.
  - Non-routable IP addresses (RFC 1918 private ranges, loopback `127.0.0.0/8`, link-local `169.254.0.0/16`, IPv6 loopback `::1`) are blocked during DNS resolution.
  - Custom ports, userinfo, and query parameter overrides are rejected.
  - Redirects and HTTP proxies are disabled on outbound webhook clients.
- **Write-Only Storage**: Webhook tokens and secrets are write-only through the API; they are never reflected back in API responses.
- **Notification contents**: Enabling a Project integration sends its project/milestone name, task title, status, priority, assignee display names and a description excerpt to that provider. Legacy HTML descriptions are converted to text; description excerpts are limited to 1,000 Unicode characters and assignee names to 200. Longer content is explicitly marked as truncated. Telegram HTML and Slack control characters are escaped, and Discord mentions are disabled. Comments and credentials are not included. Enable integrations only for destinations allowed to receive this Project's content.

---

## 6. Content Security Policy (CSP) & XSS Defenses

Trestle enforces a strict Content Security Policy header on all HTML responses:
```http
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
```

- **No Remote CDNs**: All scripts, styles, and fonts (Mona Sans) are self-hosted and bundled.
- **No Inline Styles**: The CSP explicitly forbids `style="..."` attributes. Dynamic properties are passed through Svelte CSS variables (`style:--status-color`).
- **Markdown Sanitization**: User-submitted markdown (descriptions, comments) is rendered with an allowlist-based HTML sanitizer. Raw `<script>`, `<iframe>`, and dangerous attributes (`onclick`, `javascript:`) are stripped.

## Document and upload boundaries

Documents are private to whole-workspace members; whole-workspace guests can read/export but cannot mutate. Project-only members cannot access Workspace documents. Owner/admin roles archive and restore. Any non-guest may create/edit active pages. Every save checks the supplied version; conflicting saves return 409. History and backlinks use the same Workspace scope. Content is portable Markdown, rendered by the existing sanitizer; raw HTML and external images are not executed or fetched. UUID links to other Workspaces are never resolved into backlinks. No public document sharing is implemented.

Uploads are bounded before multipart parsing, temporary parts are cleaned up, and MIME types are determined from bytes rather than trusted request metadata. SVG is limited to passive geometry with a strict element/attribute allowlist; scripts, links, external resources, styles and DTDs are rejected. Protected Workspace/Project/user-avatar image responses use private/no-store cache policy. User avatars require a session and either the same user, whole-workspace membership in a shared Workspace, or a currently shared project grant. Existing stored images are not retroactively rewritten. Integration secrets are write-only in the API. With `TRESTLE_INTEGRATION_KEY` configured, new credentials are encrypted with AES-256-GCM, a fresh random nonce and associated data binding the Workspace, Project and provider. Existing plaintext rows remain readable until an operator runs `protectintegrations`. Missing/wrong keys or invalid ciphertext fail closed; the API will not overwrite an encrypted row with plaintext. The offline command encrypts legacy rows and can rotate keys atomically. Protect the database, application host, provider account and key independently; this does not protect against a compromised application, or remove plaintext already present in old backups/WAL. See [operations](operations.md#protect-integration-credentials).
