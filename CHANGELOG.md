# Changelog

## v0.4.0

### Added
- Whole-workspace and selected-project access scopes for Members and Guests, with an editable project checklist in Workspace member management. Existing memberships keep whole-workspace access; Owners and Admins always remain workspace-wide.
- Project-specific member rosters, permission-aware navigation, and filtered workspace task search.
- Server-side project grant enforcement, including task assignment, project dependencies, avatar visibility and timers. Composite foreign keys prevent grants crossing workspace boundaries.
- PostgreSQL and browser regression coverage for granting, changing and revoking project access, including mobile layouts.

### Fixed
- Task creation displays selected assignees as profile-image avatars with initials as the fallback, rather than name badges.
- Restricted users cannot discover inaccessible projects through workspace-only resources, search or cross-project dependencies.
- Revoking access immediately prevents new timer actions in that project; concurrent timer starts are serialized with membership changes.
- Updated documentation, access guidance and browser assertions to match the new permissions.
- Fixed overdue-date wrapping and constrained task drawer/editor layouts on narrow screens with enlarged text.

### Upgrade notes
- Back up PostgreSQL and retain your configuration and integration encryption key before upgrading. The forward-only migration adds access scopes and explicit project grants without changing existing membership access.
- Existing assignments and recorded time are preserved. On revocation, any active unlogged timer in an inaccessible project is discarded; older dependency activity without a project identifier is hidden from restricted users.
- The fork release provides source archives and a checksummed Linux AMD64 binary. It does not promote an official Docker Hub image.

## v0.3.1

### Fixed
- Windows runner distinguishes a failed WinGet Docker Desktop install from a successful install or explicit restart request.
- Discovers per-user and machine Docker Desktop installations, preserves portable tool PATH entries, and selects a ready Docker or Podman engine.
- Safe existing-checkout handling and actionable Windows setup/recovery documentation.
- Hidden avatar-upload inputs no longer create horizontal page overflow at 320px and 360px; the visible upload label shows keyboard focus.
- Updated vulnerable transitive `parse5` to 8.1.1.

### Added
- Windows `-ExternalDatabase` option for preconfigured PostgreSQL, without Docker or database lifecycle/password changes.
- Installer regression checks for PowerShell 7 and Windows PowerShell 5.1.

No new database migrations are introduced by this patch. For Windows setup, see [the Windows guide](docs/windows-setup.md).

## v0.3.0

### Added
- Native, non-root Linux/macOS hosting with private PostgreSQL, generated credentials, a setup/start script, and an experimental Android ARM64 Termux path.
- Verified custom-format PostgreSQL backup and isolated transactional restore.
- Optional AES-256-GCM encryption for stored chat integration credentials, with migration and offline protection/key rotation.
- Documentation pages for release changes, secure integration setup, native installation, and recovery.

### Fixed
- Concurrent manual integration tests now claim their cooldown in PostgreSQL; stale Telegram topic deliveries cannot overwrite newer configuration.
- Mobile navigation, knowledge graph, avatar upload controls, date pickers, and floating menus fit narrow viewports and enlarged text.
- Selected document titles and backlink controls use high-contrast text; keyboard skip links preserve the active route.
- Additional real-data browser reflow coverage and documentation navigation/search tests.

### Upgrade notes
- Verify a complete PostgreSQL backup and retain the previous release/image digest before migration.
- New native deployments generate an integration encryption key. Existing deployments must explicitly configure a key and run `trestle protectintegrations` offline. Retain previous keys for matching backups.
- Native Linux setup/recovery was tested; macOS, Windows and physical Android/iOS testing remains pending. Termux is experimental. JSON/CSV workspace import and in-app full restore are not available.
- An official container release requires the existing CI, digest verification, native tests and production-release approval. Do not assume a versioned Docker image or hosted installer is available until published.

See [native hosting](docs/native-hosting.md), [operations](docs/operations.md) and [the documentation site](https://tresstle.vercel.app/#release-notes).
