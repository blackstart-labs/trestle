<script lang="ts">
  import { onMount } from "svelte";
  import { ask, askDiscard } from "../lib/confirm";
  import Button from "../ui/Button.svelte";
  import InputField from "../ui/InputField.svelte";
  import Feedback from "../ui/Feedback.svelte";
  import Icon from "../ui/Icon.svelte";
  import Modal from "../ui/Modal.svelte";
  import Toast from "../ui/Toast.svelte";
  import Select from "../ui/Select.svelte";
  import Avatar from "../ui/Avatar.svelte";
  import type { Project } from "../projects/ProjectsView.svelte";

  type AccessScope = "workspace" | "projects";

  export interface Member {
    user_id: string;
    username: string;
    display_name: string;
    role: "owner" | "admin" | "member" | "guest";
    avatar_url?: string | null;
    access_scope?: AccessScope;
    project_ids?: string[];
  }

  let {
    workspace,
    currentUserId,
    onleave,
  }: {
    workspace: { id: string; name: string; slug: string; role: string };
    currentUserId: string;
    onleave?: () => void;
  } = $props();

  let members = $state<Member[]>([]);
  let loading = $state(true);
  let errorMessage = $state<string | null>(null);
  let successMessage = $state<string | null>(null);

  // Add member form state
  let addUsername = $state("");
  let addRole = $state<"admin" | "member" | "guest">("member");
  let adding = $state(false);
  let addScope = $state<AccessScope>("workspace");
  let addProjects = $state<string[]>([]);
  let projects = $state<Project[]>([]);
  let projectsLoading = $state(false);
  let projectsLoaded = $state(false);
  let projectsError = $state(false);
  let accessMember = $state<Member | null>(null);
  let editScope = $state<AccessScope>("workspace");
  let editProjects = $state<string[]>([]);
  let savingAccess = $state(false);
  let accessError = $state("");

  const scopeOptions = [
    {
      value: "workspace",
      label: "Whole workspace",
      description: "All current and future projects.",
    },
    {
      value: "projects",
      label: "Specific projects",
      description: "Only the projects you select.",
    },
  ];

  async function loadProjects() {
    if (projectsLoading || projectsLoaded) return;
    projectsLoading = true;
    projectsError = false;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects?include_archived=true`,
        { cache: "no-store" },
      );
      if (!res.ok) throw new Error();
      const data = await res.json();
      projects = data.projects || [];
      projectsLoaded = true;
    } catch {
      projectsError = true;
    } finally {
      projectsLoading = false;
    }
  }

  function projectSummary(member: Member) {
    if (member.access_scope !== "projects") return "Whole workspace";
    const ids = member.project_ids ?? [];
    if (!ids.length) return "No projects";
    if (!projectsLoaded)
      return `${ids.length} ${ids.length === 1 ? "project" : "projects"}`;
    return ids
      .map(
        (id) =>
          projects.find((p) => p.id === id)?.name ?? "Unavailable project",
      )
      .join(", ");
  }

  function openAccess(member: Member) {
    accessMember = member;
    editScope = member.access_scope ?? "workspace";
    editProjects = [...(member.project_ids ?? [])];
    accessError = "";
    if (editScope === "projects") void loadProjects();
  }

  async function closeAccess() {
    if (!accessMember || savingAccess) return;
    const initialScope = accessMember.access_scope ?? "workspace";
    const original = accessMember.project_ids ?? [];
    const changed =
      editScope !== initialScope ||
      (editScope === "projects" &&
        (editProjects.length !== original.length ||
          editProjects.some((id) => !original.includes(id))));
    if (
      changed &&
      !(await askDiscard("Your project access changes have not been saved."))
    )
      return;
    accessMember = null;
  }

  async function saveAccess(e: SubmitEvent) {
    e.preventDefault();
    if (
      !accessMember ||
      savingAccess ||
      (editScope === "projects" && !projectsLoaded)
    )
      return;
    savingAccess = true;
    accessError = "";
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/members/${accessMember.user_id}/access`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": getCsrfToken() || "",
          },
          body: JSON.stringify({
            access_scope: editScope,
            project_ids: editScope === "projects" ? editProjects : [],
          }),
        },
      );
      if (!res.ok) {
        accessError =
          res.status === 404
            ? "A selected project or member is no longer available. Reload the page and try again."
            : "Could not update access. Check the permissions and try again.";
        return;
      }
      const updated = await res.json();
      members = members.map((m) =>
        m.user_id === updated.user_id ? updated : m,
      );
      successMessage = `Updated @${updated.username}'s access.`;
      accessMember = null;
    } catch {
      accessError = "Network error updating access.";
    } finally {
      savingAccess = false;
    }
  }

  // Transfer ownership modal state
  let showTransferModal = $state(false);
  let transferTargetId = $state("");
  let transferPassword = $state("");
  let transferring = $state(false);
  let transferError = $state<string | null>(null);

  const canAdd = $derived(
    workspace.role === "owner" || workspace.role === "admin",
  );

  const roleOptions = [
    {
      value: "admin",
      label: "Admin",
      description: "Manages projects, workflows and members.",
    },
    {
      value: "member",
      label: "Member",
      description: "Works on projects and their tasks.",
    },
    {
      value: "guest",
      label: "Guest",
      description:
        "Can view and comment in accessible projects; cannot edit tasks.",
    },
  ];

  const roleHelp: Record<"admin" | "member" | "guest", string> = {
    admin: "Manages projects, workflows and members.",
    member: "Works on projects and their tasks.",
    guest: "Can view and comment in accessible projects; cannot edit tasks.",
  };

  function getCsrfToken(): string | null {
    if (typeof document === "undefined") return null;
    for (const part of document.cookie.split(";")) {
      const trimmed = part.trim();
      if (trimmed.startsWith("trestle-csrf=")) {
        return trimmed.slice("trestle-csrf=".length);
      }
    }
    return null;
  }

  async function loadMembers() {
    loading = true;
    errorMessage = null;
    try {
      const res = await fetch(`/api/v1/workspaces/${workspace.id}/members`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (res.status === 200) {
        const data = await res.json();
        members = data.members || [];
        if (members.some((m) => m.access_scope === "projects"))
          void loadProjects();
      } else {
        errorMessage = "Failed to load workspace members.";
      }
    } catch {
      errorMessage = "Network error loading members.";
    } finally {
      loading = false;
    }
  }

  async function handleAddMember(e: SubmitEvent) {
    e.preventDefault();
    if (
      !addUsername.trim() ||
      adding ||
      (addScope === "projects" && (!projectsLoaded || !addProjects.length))
    )
      return;

    adding = true;
    errorMessage = null;
    successMessage = null;
    const csrf = getCsrfToken();

    try {
      const res = await fetch(`/api/v1/workspaces/${workspace.id}/members`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        },
        body: JSON.stringify({
          username: addUsername.trim(),
          role: addRole,
          access_scope: addScope,
          project_ids: addScope === "projects" ? addProjects : [],
        }),
      });

      if (res.status === 201) {
        const newMember = await res.json();
        members = [...members, newMember];
        addUsername = "";
        addScope = "workspace";
        addProjects = [];
        successMessage = `Added @${newMember.username} as ${newMember.role}.`;
      } else if (res.status === 409) {
        errorMessage = "User is already a member of this workspace.";
      } else if (res.status === 404) {
        errorMessage =
          "User or project not found. Ensure the account and selected projects exist.";
      } else if (res.status === 400) {
        errorMessage = "Invalid username, role or project access.";
      } else if (res.status === 403) {
        errorMessage = "You do not have permission to add members.";
      } else {
        errorMessage = "Failed to add member.";
      }
    } catch {
      errorMessage = "Network error adding member.";
    } finally {
      adding = false;
    }
  }

  async function handleRoleChange(member: Member, newRole: string) {
    errorMessage = null;
    successMessage = null;
    const csrf = getCsrfToken();

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/members/${member.user_id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf } : {}),
          },
          body: JSON.stringify({ role: newRole }),
        },
      );

      if (res.status === 200) {
        const updated = await res.json();
        members = members.map((m) =>
          m.user_id === member.user_id ? updated : m,
        );
        successMessage = `Updated @${member.username}'s role to ${newRole}.`;
      } else if (res.status === 409) {
        errorMessage = "Cannot demote the last active owner.";
      } else if (res.status === 403) {
        errorMessage = "Permission denied changing member role.";
      } else {
        errorMessage = "Failed to update member role.";
      }
    } catch {
      errorMessage = "Network error updating member role.";
    }
  }

  async function handleRemoveMember(member: Member) {
    const isSelf = member.user_id === currentUserId;
    const confirmed = await ask(
      isSelf
        ? {
            title: `Leave ${workspace.name}?`,
            description:
              "You will lose access until an owner or admin adds you again.",
            confirm: "Leave workspace",
            danger: true,
          }
        : {
            title: `Remove @${member.username}?`,
            description: `They will lose access to ${workspace.name} until they are added again.`,
            confirm: "Remove member",
            danger: true,
          },
    );
    if (!confirmed) return;

    errorMessage = null;
    successMessage = null;
    const csrf = getCsrfToken();

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/members/${member.user_id}`,
        {
          method: "DELETE",
          headers: csrf ? { "X-CSRF-Token": csrf } : {},
        },
      );

      if (res.status === 204) {
        members = members.filter((m) => m.user_id !== member.user_id);
        if (isSelf && onleave) {
          onleave();
        } else {
          successMessage = `Removed @${member.username} from workspace.`;
        }
      } else if (res.status === 409) {
        errorMessage = "Cannot remove the last active owner.";
      } else if (res.status === 403) {
        errorMessage = "Permission denied removing member.";
      } else {
        errorMessage = "Failed to remove member.";
      }
    } catch {
      errorMessage = "Network error removing member.";
    }
  }

  async function handleTransferOwnership(e: SubmitEvent) {
    e.preventDefault();
    if (!transferTargetId || !transferPassword) return;

    transferring = true;
    transferError = null;
    const csrf = getCsrfToken();

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/transfer-ownership`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf } : {}),
          },
          body: JSON.stringify({
            target_user_id: transferTargetId,
            password: transferPassword,
          }),
        },
      );

      if (res.status === 200) {
        showTransferModal = false;
        transferPassword = "";
        successMessage = "Workspace ownership transferred successfully.";
        workspace.role = "admin";
        await loadMembers();
      } else if (res.status === 401) {
        transferError = "Invalid password confirmation.";
      } else if (res.status === 403) {
        transferError = "Only the workspace owner can transfer ownership.";
      } else {
        transferError = "Failed to transfer ownership.";
      }
    } catch {
      transferError = "Network error during ownership transfer.";
    } finally {
      transferring = false;
    }
  }

  onMount(() => {
    void loadMembers();
  });
</script>

<section class="members" aria-labelledby="members-heading">
  <div class="page-head">
    <div>
      <h2 id="members-heading" tabindex="-1">Members of {workspace.name}</h2>
      <p>Manage workspace access, roles and ownership.</p>
    </div>
    {#if workspace.role === "owner" && members.some((m) => m.user_id !== currentUserId && m.access_scope !== "projects")}
      <div class="page-actions">
        <button type="button" onclick={() => (showTransferModal = true)}>
          <Icon name="user" size={16} />
          Transfer ownership
        </button>
      </div>
    {/if}
  </div>

  <div class="stack messages">
    {#if errorMessage}
      <Feedback tone="danger">{errorMessage}</Feedback>
    {/if}
  </div>

  <Toast message={successMessage} onclear={() => (successMessage = null)} />

  <div class="members-layout" class:with-form={canAdd}>
    <div class="panel table-panel">
      <div class="panel-head">
        <h3 class="panel-title">People</h3>
        {#if !loading}
          <span class="note num"
            >{members.length}
            {members.length === 1 ? "member" : "members"}</span
          >
        {/if}
      </div>

      {#if loading}
        <p class="note loading-note">Loading members…</p>
      {:else}
        <table class="members-table" aria-label="Workspace members">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Role &amp; access</th>
              <th scope="col"><span class="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {#each members as member (member.user_id)}
              <tr>
                <td>
                  <div class="member-info">
                    <Avatar
                      id={member.user_id}
                      name={member.display_name}
                      avatarUrl={member.avatar_url}
                    />
                    <span class="member-text">
                      <span class="member-name">
                        <span>{member.display_name}</span>
                        {#if member.user_id === currentUserId}
                          <span class="you">You</span>
                        {/if}
                      </span>
                      <span class="member-handle">@{member.username}</span>
                    </span>
                  </div>
                </td>
                <td>
                  {#if (workspace.role === "owner" && member.role !== "owner") || (workspace.role === "admin" && member.role !== "owner")}
                    <span class="role-select">
                      <Select
                        variant="chip"
                        label="Change role for @{member.username}"
                        value={member.role}
                        options={member.access_scope === "projects"
                          ? roleOptions.filter((o) => o.value !== "admin")
                          : roleOptions}
                        onchange={(v) => handleRoleChange(member, v)}
                      />
                    </span>
                  {:else}
                    <span class="pill role-badge" data-role={member.role}
                      >{member.role}</span
                    >
                  {/if}
                  <div class="member-access">
                    {#if canAdd && (member.role === "member" || member.role === "guest")}
                      <button
                        type="button"
                        class="btn-quiet access-edit"
                        aria-label="Edit access for @{member.username}"
                        title={projectSummary(member)}
                        onclick={() => openAccess(member)}
                      >
                        <Icon
                          name={member.access_scope === "projects"
                            ? "folder"
                            : "layers"}
                          size={14}
                        />
                        <span
                          >{member.access_scope === "projects"
                            ? `Project access · ${projectSummary(member)}`
                            : "Whole workspace"}</span
                        >
                        <Icon name="chevron-down" size={12} />
                      </button>
                    {:else}
                      <span class="note">{projectSummary(member)}</span>
                    {/if}
                  </div>
                </td>
                <td class="actions-cell">
                  {#if member.user_id === currentUserId}
                    {#if member.role !== "owner"}
                      <button
                        type="button"
                        class="btn-danger-quiet"
                        onclick={() => handleRemoveMember(member)}
                      >
                        Leave
                      </button>
                    {:else}
                      <span class="note">Sole owner</span>
                    {/if}
                  {:else if workspace.role === "owner" || (workspace.role === "admin" && member.role !== "owner")}
                    <button
                      type="button"
                      class="btn-danger-quiet"
                      onclick={() => handleRemoveMember(member)}
                    >
                      Remove
                    </button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>

    {#if canAdd}
      <div class="panel panel-pad add-member">
        <h3>Add a member</h3>
        <p class="note">Add an existing user account to this workspace.</p>
        <form onsubmit={handleAddMember} class="form-grid">
          <InputField
            id="add-username"
            label="Username"
            hint="User must already be provisioned on this instance."
            bind:value={addUsername}
            required
          />
          <div class="field">
            <label for="add-role">Role</label>
            <Select
              id="add-role"
              value={addRole}
              options={roleOptions}
              onchange={(v) => {
                addRole = v as typeof addRole;
                if (addRole === "admin") {
                  addScope = "workspace";
                  addProjects = [];
                }
              }}
            />
            <p class="note">{roleHelp[addRole]}</p>
          </div>
          <div class="field">
            <label for="add-scope">Access</label>
            <Select
              id="add-scope"
              value={addScope}
              options={scopeOptions}
              disabled={adding || addRole === "admin"}
              onchange={(v) => {
                addScope = v as AccessScope;
                if (addScope === "projects") void loadProjects();
              }}
            />
            <p class="note">
              {addRole === "admin"
                ? "Admins always have whole workspace access."
                : addScope === "workspace"
                  ? "Includes all current and future projects."
                  : "Only selected projects will be accessible."}
            </p>
          </div>
          {#if addScope === "projects"}
            {@render projectChecklist(
              addProjects,
              (ids) => (addProjects = ids),
              adding,
            )}
          {/if}
          <Button
            type="submit"
            variant="primary"
            disabled={adding ||
              !addUsername.trim() ||
              (addScope === "projects" &&
                (!projectsLoaded || !addProjects.length))}
          >
            {adding ? "Adding…" : "Add to workspace"}
          </Button>
        </form>
      </div>
    {/if}
  </div>

  {#if accessMember}
    <Modal
      title="Edit project access"
      description="Control which projects @{accessMember.username} can open."
      onclose={closeAccess}
    >
      <form class="form-grid" onsubmit={saveAccess}>
        {#if accessError}<Feedback tone="danger">{accessError}</Feedback>{/if}
        <div class="field">
          <label for="edit-scope">Access</label>
          <Select
            id="edit-scope"
            value={editScope}
            options={scopeOptions}
            disabled={savingAccess}
            onchange={(v) => {
              editScope = v as AccessScope;
              if (editScope === "projects") void loadProjects();
            }}
          />
        </div>
        {#if editScope === "projects"}
          {@render projectChecklist(
            editProjects,
            (ids) => (editProjects = ids),
            savingAccess,
          )}
          <p class="note">
            {editProjects.length
              ? "Projects not selected will be inaccessible. Future projects are not included."
              : "No selected projects. Saving will revoke all project access for this member."}
          </p>
        {:else}
          <p class="note">
            This member will be able to access all current and future projects
            and workspace-level features permitted by their role.
          </p>
        {/if}
        <div class="dialog-actions">
          <Button onclick={closeAccess} disabled={savingAccess}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            disabled={savingAccess ||
              (editScope === "projects" && !projectsLoaded)}
            >{savingAccess ? "Saving…" : "Save access"}</Button
          >
        </div>
      </form>
    </Modal>
  {/if}

  {#if showTransferModal}
    <Modal
      title="Transfer workspace ownership"
      onclose={() => {
        if (transferring) return;
        showTransferModal = false;
        transferPassword = "";
        transferError = null;
      }}
    >
      <p class="note transfer-note">
        Transfer ownership of <strong>{workspace.name}</strong> to another
        member. You will be assigned the <strong>Admin</strong> role. This requires
        fresh password confirmation.
      </p>

      {#if transferError}
        <Feedback tone="danger">{transferError}</Feedback>
      {/if}

      <form onsubmit={handleTransferOwnership} class="form-grid">
        <div class="field">
          <label for="transfer-target">New owner</label>
          <Select
            id="transfer-target"
            value={transferTargetId}
            placeholder="Select a member"
            options={members
              .filter(
                (m) =>
                  m.user_id !== currentUserId && m.access_scope !== "projects",
              )
              .map((m) => ({
                value: m.user_id,
                label: m.display_name,
                hint: `@${m.username} · ${m.role}`,
              }))}
            onchange={(v) => (transferTargetId = v)}
          />
        </div>

        <InputField
          id="transfer-password"
          label="Your password confirmation"
          type="password"
          hint="Re-authenticate to confirm ownership transfer."
          bind:value={transferPassword}
          required
        />

        <div class="dialog-actions">
          <button
            type="button"
            class="btn-quiet"
            onclick={() => {
              showTransferModal = false;
              transferPassword = "";
              transferError = null;
            }}
          >
            Cancel
          </button>
          <Button
            type="submit"
            variant="primary"
            disabled={transferring || !transferTargetId || !transferPassword}
          >
            {transferring ? "Transferring…" : "Confirm transfer"}
          </Button>
        </div>
      </form>
    </Modal>
  {/if}
</section>

{#snippet projectChecklist(
  selected: string[],
  onChange: (ids: string[]) => void,
  disabled: boolean,
)}
  <fieldset class="project-grants" {disabled}>
    <legend class="field-label">Projects ({selected.length} selected)</legend>
    {#if projectsLoading}
      <p class="note">Loading projects…</p>
    {:else if projectsError}
      <Feedback tone="danger">Could not load projects.</Feedback>
      <Button onclick={() => void loadProjects()}>Retry</Button>
    {:else if projects.length === 0}
      <p class="note">No projects available. Create a project first.</p>
    {:else}
      <div class="grant-list">
        {#each projects as project (project.id)}
          <label class="grant-option">
            <input
              type="checkbox"
              checked={selected.includes(project.id)}
              onchange={(e) =>
                onChange(
                  e.currentTarget.checked
                    ? [...selected, project.id]
                    : selected.filter((id) => id !== project.id),
                )}
            />
            <span
              >{project.name}<small
                >{project.key}{project.archived ? " · Archived" : ""}</small
              ></span
            >
          </label>
        {/each}
      </div>
    {/if}
  </fieldset>
{/snippet}

<style>
  .member-access {
    margin-top: var(--space-1);
    max-width: 12rem;
    overflow-wrap: anywhere;
  }
  .access-edit {
    max-width: 100%;
    justify-content: flex-start;
    gap: var(--space-1);
    font-size: var(--text-small);
    color: var(--text-secondary);
    text-align: left;
    white-space: normal;
  }
  .access-edit span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .access-edit :global(svg) {
    flex-shrink: 0;
  }
  .project-grants {
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius);
    margin: 0;
    padding: var(--space-2);
    min-width: 0;
  }
  .project-grants legend {
    padding: 0 var(--space-1);
  }
  .grant-list {
    max-height: 14rem;
    overflow-y: auto;
    display: grid;
    gap: var(--space-1);
  }
  .grant-option {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2);
    min-height: 2.75rem;
    border-radius: var(--radius-xs);
    cursor: pointer;
  }
  .grant-option:hover {
    background: var(--hover);
  }
  .grant-option input {
    accent-color: var(--accent);
    flex-shrink: 0;
  }
  .grant-option span {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .grant-option small {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .messages {
    margin-bottom: var(--space-4);
  }

  .messages:empty {
    display: none;
  }

  .members-layout {
    display: grid;
    gap: var(--space-6);
    align-items: start;
  }

  .members-layout.with-form {
    grid-template-columns: minmax(0, 1fr) minmax(18rem, 22rem);
  }

  .table-panel {
    overflow: hidden;
  }

  .loading-note {
    padding: var(--space-5);
  }

  .members-table {
    width: 100%;
    border-collapse: collapse;
  }

  .members-table th {
    padding: var(--space-2) var(--space-5);
    text-align: left;
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--text-muted);
    background: var(--surface-sunken);
    border-bottom: var(--border-width) solid var(--line);
  }

  .members-table td {
    padding: var(--space-3) var(--space-5);
    border-bottom: var(--border-width) solid var(--line);
    vertical-align: middle;
  }

  .members-table tr:last-child td {
    border-bottom: 0;
  }

  .members-table tbody tr {
    transition: background-color var(--transition-fast);
  }

  .members-table tbody tr:hover {
    background: var(--hover);
  }

  .member-info {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }

  .member-text {
    display: grid;
    min-width: 0;
    line-height: 1.3;
  }

  .member-name {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-weight: 580;
    color: var(--text);
  }

  .you {
    padding: 0.0625rem 0.4rem;
    border-radius: var(--radius-xs);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 0.6875rem;
    font-weight: 650;
  }

  .member-handle {
    font-size: var(--text-small);
    color: var(--text-muted);
  }

  .role-select {
    display: block;
    width: 8.5rem;
  }

  .role-badge {
    text-transform: capitalize;
  }

  .role-badge[data-role="owner"] {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .actions-cell {
    text-align: right;
    white-space: nowrap;
  }

  .add-member {
    display: grid;
    gap: var(--space-2);
    position: sticky;
    top: calc(var(--topbar-height) + var(--space-4));
  }

  .add-member h3 {
    font-size: var(--text-section);
  }

  .add-member form {
    margin-top: var(--space-3);
  }

  .transfer-note {
    font-size: var(--text-small);
    color: var(--text-secondary);
  }

  @media (max-width: 64rem) {
    .members-layout.with-form {
      grid-template-columns: minmax(0, 1fr);
    }

    .add-member {
      position: static;
    }
  }

  /* Phone: each member becomes a two-line card row. */
  @media (max-width: 40rem) {
    .members-table thead {
      display: none;
    }

    .members-table,
    .members-table tbody,
    .members-table tr,
    .members-table td {
      display: block;
    }

    .members-table tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--space-2) var(--space-3);
      padding: var(--space-3) var(--space-4);
      border-bottom: var(--border-width) solid var(--line);
    }

    .members-table tr:last-child {
      border-bottom: 0;
    }

    .members-table td {
      padding: 0;
      border: 0;
    }

    .members-table td:first-child {
      grid-column: 1 / -1;
    }

    .actions-cell {
      align-self: center;
    }
  }
</style>
