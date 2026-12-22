<script lang="ts">
  import { tick } from "svelte";
  import Appearance from "./Appearance.svelte";
  import Readiness from "./Readiness.svelte";
  import Integrations from "./Integrations.svelte";
  import Domains from "./Domains.svelte";
  import Feedback from "./ui/Feedback.svelte";
  import ProfileSettings from "./auth/ProfileSettings.svelte";
  import WorkspaceSettings from "./auth/WorkspaceSettings.svelte";
  import type { Workspace } from "./auth/WorkspaceChooser.svelte";
  import type { User } from "./auth/SignIn.svelte";

  let {
    workspace = null,
    user = null,
    signedIn = false,
    checkingAuth = false,
    initialProjectId = "",
    section = "",
    onselectsection,
    onselectworkspace,
    onworkspaceupdated,
    onuserupdated,
    ondomainedit,
  }: {
    workspace?: Workspace | null;
    user?: User | null;
    signedIn?: boolean;
    checkingAuth?: boolean;
    initialProjectId?: string;
    section?: string;
    onselectsection?: (
      section: string,
    ) => boolean | void | Promise<boolean | void>;
    onselectworkspace?: (ws: Workspace) => void;
    onworkspaceupdated?: (ws: Workspace) => void;
    onuserupdated?: (u: User) => void;
    ondomainedit?: (dirty: boolean) => void;
  } = $props();

  const projectRestricted = $derived(workspace?.access_scope === "projects");

  async function focusHeading(targetSection: string) {
    await tick();
    const headingId =
      targetSection === "profile"
        ? "profile-heading"
        : targetSection === "workspace"
          ? "ws-heading"
          : targetSection;
    let heading =
      document.getElementById(headingId) ||
      document.getElementById(targetSection);
    if (!heading) {
      await tick();
      heading =
        document.getElementById(headingId) ||
        document.getElementById(targetSection);
    }
    heading?.focus();
  }

  async function handleTabClick(e: MouseEvent, targetSection: string) {
    e.preventDefault();
    if ((await onselectsection?.(targetSection)) === false) return;
    try {
      history.replaceState(null, "", "#" + targetSection);
    } catch {}
    void focusHeading(targetSection);
  }
</script>

<section class="settings" aria-labelledby="settings-heading">
  <div class="page-head">
    <div>
      <h1 id="settings-heading" tabindex="-1">Settings</h1>
      <p>
        Workspace, profile, appearance, instance health, and project
        integrations.
      </p>
    </div>
  </div>

  <nav class="page-actions settings-sections" aria-label="Settings sections">
    {#if signedIn && user}
      <a
        href="#profile"
        aria-current={section === "profile" ? "page" : undefined}
        onclick={(e) => handleTabClick(e, "profile")}>Profile</a
      >
    {/if}
    {#if workspace && !projectRestricted}
      <a
        href="#workspace"
        aria-current={section === "workspace" ? "page" : undefined}
        onclick={(e) => handleTabClick(e, "workspace")}>Workspace</a
      >
    {/if}
    <a
      href="#appearance"
      aria-current={section === "appearance" ||
      (!section && !workspace && !user) ||
      (section !== "integration" &&
        section !== "workspace" &&
        section !== "profile" &&
        section !== "domains")
        ? "page"
        : undefined}
      onclick={(e) => handleTabClick(e, "appearance")}>Appearance</a
    >
    {#if !projectRestricted}
      <a
        href="#integration"
        aria-current={section === "integration" ? "page" : undefined}
        onclick={(e) => handleTabClick(e, "integration")}>Integration</a
      >
    {/if}
    {#if signedIn && user?.instance_operator}
      <a
        href="#domains"
        aria-current={section === "domains" ? "page" : undefined}
        onclick={(e) => handleTabClick(e, "domains")}>Domains</a
      >
    {/if}
  </nav>

  {#if section === "profile" && user}
    <div class="settings-single">
      <ProfileSettings {user} {onuserupdated} />
    </div>
  {:else if projectRestricted && (section === "workspace" || section === "integration")}
    <Feedback
      >Workspace settings are not available with project-only access.</Feedback
    >
  {:else if section === "workspace" && workspace}
    <div class="settings-single">
      {#key workspace.id}<WorkspaceSettings
          {workspace}
          {onworkspaceupdated}
        />{/key}
    </div>
  {:else if section === "integration"}
    <Integrations
      {workspace}
      {signedIn}
      {initialProjectId}
      {onselectworkspace}
    />
  {:else if section === "domains"}
    <div class="settings-single">
      {#if signedIn && user?.instance_operator}
        <Domains ondirtychange={ondomainedit} />
      {:else}
        <section class="panel panel-pad" aria-labelledby="domains">
          <div class="settings-panel-heading">
            <h2 id="domains" tabindex="-1">Domains</h2>
            <p>Set the address used in task notification links.</p>
          </div>
          {#if checkingAuth}
            <Feedback announcement="status">Checking instance access…</Feedback>
          {:else}
            <Feedback
              >Sign in as an instance operator to manage domains.</Feedback
            >
          {/if}
        </section>
      {/if}
    </div>
  {:else}
    <div class="settings-grid">
      <Appearance />
      <Readiness />
    </div>
  {/if}
</section>

<style>
  .settings-sections {
    margin-bottom: var(--space-5);
    gap: var(--space-5);
    border-bottom: var(--border-width) solid var(--line);
  }
  .settings-sections a {
    display: inline-flex;
    align-items: center;
    min-height: var(--control-height);
    border-bottom: 2px solid transparent;
    text-decoration: none;
    color: var(--text-muted);
  }
  .settings-sections a[aria-current="page"] {
    border-bottom-color: var(--accent);
    color: var(--text);
  }
  .settings-grid {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: var(--space-5);
    align-items: start;
  }
  .settings-single {
    max-width: 44rem;
  }

  @media (max-width: 64rem) {
    .settings-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
