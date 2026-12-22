<script lang="ts">
  import Feedback from "../ui/Feedback.svelte";
  import Button from "../ui/Button.svelte";
  import Icon from "../ui/Icon.svelte";
  import Modal from "../ui/Modal.svelte";
  import Select from "../ui/Select.svelte";
  import { sheet } from "../lib/motion";
  import { flip } from "svelte/animate";

  export interface TaskStatus {
    id: string;
    workspace_id: string;
    project_id: string;
    name: string;
    category: "backlog" | "unstarted" | "started" | "completed" | "cancelled";
    color: string;
    position: number;
    created_at: string;
    updated_at: string;
  }

  let {
    workspace,
    project,
    statuses = [],
    onclose,
    onstatusesupdated,
  }: {
    workspace: { id: string; name: string; slug: string; role: string };
    project: { id: string; name: string; key: string };
    statuses?: TaskStatus[];
    onclose: () => void;
    onstatusesupdated?: (statuses: TaskStatus[]) => void;
  } = $props();

  let localStatuses = $state<TaskStatus[]>([]);
  let loading = $state(false);
  let reordering = $state(false);
  let error = $state<string | null>(null);
  let success = $state<string | null>(null);

  // New status form state
  let showCreateForm = $state(false);
  let newName = $state("");
  let newCategory = $state<TaskStatus["category"]>("started");
  let newColor = $state("#315b3b");
  let creating = $state(false);
  let createError = $state<string | null>(null);

  // Edit status state
  let editingStatusId = $state<string | null>(null);
  let editName = $state("");
  let editColor = $state("");
  let savingEdit = $state(false);

  // Delete / Remap state
  let statusToDelete = $state<TaskStatus | null>(null);
  let remapTargetId = $state<string>("");
  let deleting = $state(false);
  let deleteError = $state<string | null>(null);

  const canManage = $derived(
    workspace.role === "owner" || workspace.role === "admin",
  );

  const presetColors = [
    { label: "Slate", value: "#4c544c" },
    { label: "Steel Blue", value: "#1e4d79" },
    { label: "Forest Green", value: "#26633b" },
    { label: "Sage", value: "#315b3b" },
    { label: "Amber Gold", value: "#775300" },
    { label: "Crimson", value: "#9f302b" },
    { label: "Indigo", value: "#6366f1" },
    { label: "Cyan", value: "#0891b2" },
    { label: "Purple", value: "#7c3aed" },
  ];

  const categoryOptions: {
    value: TaskStatus["category"];
    label: string;
    description: string;
  }[] = [
    {
      value: "backlog",
      label: "Backlog",
      description: "Ideas and work noted for future consideration",
    },
    {
      value: "unstarted",
      label: "Unstarted",
      description: "Triaged items ready to begin execution (e.g. To Do)",
    },
    {
      value: "started",
      label: "Started",
      description: "Active work in development, review, or QA",
    },
    {
      value: "completed",
      label: "Completed",
      description: "Work verified and shipped (terminal success state)",
    },
    {
      value: "cancelled",
      label: "Cancelled",
      description: "Dropped or duplicate items (terminal inactive state)",
    },
  ];

  // Initialize and keep localStatuses in sync
  $effect(() => {
    if (statuses && statuses.length > 0) {
      localStatuses = [...statuses].sort((a, b) => a.position - b.position);
    }
  });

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

  export async function refreshStatuses() {
    loading = true;
    error = null;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/statuses`,
        { cache: "no-store" },
      );
      if (res.ok) {
        const data = await res.json();
        localStatuses = data.statuses || [];
        onstatusesupdated?.(localStatuses);
      } else {
        error = "Could not reload statuses.";
      }
    } catch {
      error = "Network error loading statuses.";
    } finally {
      loading = false;
    }
  }

  async function handleCreateStatus(e: Event) {
    e.preventDefault();
    createError = null;
    const trimmed = newName.trim();
    if (!trimmed) {
      createError = "Status name is required.";
      return;
    }

    const csrf = getCsrfToken();
    if (!csrf) {
      createError = "Security token missing. Please refresh.";
      return;
    }

    creating = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/statuses`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-csrf-token": csrf,
          },
          body: JSON.stringify({
            name: trimmed,
            category: newCategory,
            color: newColor,
          }),
        },
      );

      if (res.status === 201) {
        newName = "";
        newColor = "#315b3b";
        showCreateForm = false;
        success = "Status created successfully.";
        await refreshStatuses();
      } else if (res.status === 409) {
        createError = "A status with this name already exists in this project.";
      } else {
        const data = await res.json().catch(() => ({}));
        createError = data.error?.message || "Failed to create status.";
      }
    } catch {
      createError = "Network error creating status.";
    } finally {
      creating = false;
    }
  }

  function startEdit(status: TaskStatus) {
    editingStatusId = status.id;
    editName = status.name;
    editColor = status.color;
    error = null;
  }

  function cancelEdit() {
    editingStatusId = null;
    editName = "";
    editColor = "";
  }

  async function handleSaveEdit(statusId: string) {
    const trimmed = editName.trim();
    if (!trimmed) {
      error = "Status name cannot be empty.";
      return;
    }

    const csrf = getCsrfToken();
    if (!csrf) {
      error = "Security token missing. Please refresh.";
      return;
    }

    savingEdit = true;
    error = null;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/statuses/${statusId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-csrf-token": csrf,
          },
          body: JSON.stringify({
            name: trimmed,
            color: editColor,
          }),
        },
      );

      if (res.ok) {
        editingStatusId = null;
        success = "Status updated.";
        await refreshStatuses();
      } else if (res.status === 409) {
        error = "Another status already uses this name.";
      } else {
        const data = await res.json().catch(() => ({}));
        error = data.error?.message || "Could not update status.";
      }
    } catch {
      error = "Network error updating status.";
    } finally {
      savingEdit = false;
    }
  }

  async function handleMove(index: number, direction: "up" | "down") {
    if (!canManage || reordering) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= localStatuses.length) return;

    const csrf = getCsrfToken();
    if (!csrf) {
      error = "Security token missing. Please refresh.";
      return;
    }

    const previousOrder = localStatuses;
    const newOrder = [...previousOrder];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);

    // The parent and Board sort by position, so update it along with the array.
    const orderedStatuses = newOrder.map((status, position) => ({
      ...status,
      position,
    }));
    localStatuses = orderedStatuses;
    reordering = true;
    error = null;
    success = null;

    try {
      const statusIds = newOrder.map((s) => s.id);
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/statuses/positions`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-csrf-token": csrf,
          },
          body: JSON.stringify({ status_ids: statusIds }),
        },
      );

      if (res.ok) {
        onstatusesupdated?.(orderedStatuses);
      } else {
        localStatuses = previousOrder;
        const data = await res.json().catch(() => null);
        error =
          data?.error?.message || "Could not save status order. Try again.";
      }
    } catch {
      localStatuses = previousOrder;
      error =
        "Could not save status order. Check your connection and try again.";
    } finally {
      reordering = false;
    }
  }

  function promptDelete(status: TaskStatus) {
    if (localStatuses.length <= 1) {
      error = "Cannot delete the only status in the project.";
      return;
    }
    statusToDelete = status;
    deleteError = null;
    // Pre-select first valid alternative status
    const alt = localStatuses.find((s) => s.id !== status.id);
    remapTargetId = alt ? alt.id : "";
  }

  function cancelDelete() {
    statusToDelete = null;
    deleteError = null;
    remapTargetId = "";
  }

  async function handleConfirmDelete() {
    if (!statusToDelete) return;

    const csrf = getCsrfToken();
    if (!csrf) {
      deleteError = "Security token missing. Please refresh.";
      return;
    }

    deleting = true;
    deleteError = null;

    let url = `/api/v1/workspaces/${workspace.id}/projects/${project.id}/statuses/${statusToDelete.id}`;
    if (remapTargetId) {
      url += `?remap_to=${encodeURIComponent(remapTargetId)}`;
    }

    try {
      const res = await fetch(url, {
        method: "DELETE",
        headers: {
          "x-csrf-token": csrf,
        },
      });

      if (res.status === 204) {
        statusToDelete = null;
        success = "Status removed and tasks safely remapped.";
        await refreshStatuses();
      } else if (res.status === 409) {
        deleteError =
          "Cannot delete status: select a valid replacement status for existing tasks.";
      } else {
        const data = await res.json().catch(() => ({}));
        deleteError = data.error?.message || "Failed to delete status.";
      }
    } catch {
      deleteError = "Network error during status deletion.";
    } finally {
      deleting = false;
    }
  }

  function getCategoryLabel(cat: string): string {
    const found = categoryOptions.find((c) => c.value === cat);
    return found ? found.label : cat;
  }
</script>

<Modal
  wide
  title="Workflow statuses & transitions"
  description={`Configure custom project statuses while preserving canonical category completion semantics for ${project.name}.`}
  closeLabel="Close status manager"
  {onclose}
>
  {#if error}
    <Feedback tone="danger">{error}</Feedback>
  {/if}

  {#if success}
    <Feedback tone="success">{success}</Feedback>
  {/if}

  {#if reordering}
    <Feedback announcement="status">Saving status order…</Feedback>
  {/if}

  <div class="section-toolbar">
    <span class="count-label num"
      >{localStatuses.length}
      {localStatuses.length === 1 ? "status" : "statuses"} configured</span
    >
    {#if canManage && !showCreateForm}
      <Button
        disabled={reordering}
        onclick={() => {
          showCreateForm = true;
          error = null;
          success = null;
        }}
      >
        <Icon name="plus" size={16} />
        Add custom status
      </Button>
    {/if}
  </div>

  {#if showCreateForm}
    <form
      class="inset create-card"
      onsubmit={handleCreateStatus}
      aria-label="Add custom status form"
    >
      <div class="create-head">
        <span class="create-title">New project status</span>
        <button
          type="button"
          class="btn-quiet btn-icon"
          onclick={() => {
            showCreateForm = false;
            createError = null;
          }}
          aria-label="Cancel adding status"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      {#if createError}
        <Feedback tone="danger">{createError}</Feedback>
      {/if}

      <div class="form-row">
        <div class="field">
          <label for="new-status-name">Status name</label>
          <input
            id="new-status-name"
            type="text"
            bind:value={newName}
            placeholder="e.g. In Review, QA, Blocked"
            maxlength="50"
            required
          />
        </div>

        <div class="field">
          <label for="new-status-category">Canonical category</label>
          <Select
            id="new-status-category"
            value={newCategory}
            options={categoryOptions.map((o) => ({
              value: o.value,
              label: o.label,
              description: o.description,
              color: `var(--cat-${o.value})`,
            }))}
            onchange={(v) => (newCategory = v as TaskStatus["category"])}
          />
          <p class="note">
            {categoryOptions.find((c) => c.value === newCategory)?.description}
          </p>
        </div>
      </div>

      <div class="field">
        <span class="field-label">Status color</span>
        <div class="preset-palette">
          {#each presetColors as p}
            <button
              type="button"
              class="color-chip"
              style:--chip-color={p.value}
              onclick={() => (newColor = p.value)}
              title={p.label}
              aria-label={p.label}
              aria-pressed={newColor === p.value}
            ></button>
          {/each}
          <label class="custom-color">
            <input
              type="color"
              bind:value={newColor}
              aria-label="Choose custom status color"
            />
            <span class="hex-text">{newColor}</span>
          </label>
        </div>
      </div>

      <div class="dialog-actions">
        <Button
          variant="quiet"
          onclick={() => {
            showCreateForm = false;
            createError = null;
          }}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={creating || reordering}
        >
          {creating ? "Saving…" : "Save status"}
        </Button>
      </div>
    </form>
  {/if}

  <div class="status-list" role="list">
    {#each localStatuses as st, idx (st.id)}
      <div
        class="inset status-row"
        class:is-editing={editingStatusId === st.id}
        role="listitem"
        animate:flip={{ duration: 320, easing: sheet }}
      >
        {#if editingStatusId === st.id}
          <div class="inline-edit">
            <input
              type="text"
              bind:value={editName}
              maxlength="50"
              aria-label="Edit status name"
            />
            <label class="custom-color">
              <input
                type="color"
                bind:value={editColor}
                aria-label="Edit status color"
              />
              <span class="hex-text">{editColor}</span>
            </label>
            <div class="edit-actions">
              <Button variant="quiet" onclick={cancelEdit}>Cancel</Button>
              <Button
                variant="primary"
                disabled={savingEdit || reordering}
                onclick={() => handleSaveEdit(st.id)}
              >
                {savingEdit ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        {:else}
          <div class="row-lead">
            <span
              class="swatch"
              style:--chip-color={st.color}
              aria-hidden="true"
            ></span>
            <span class="status-name">{st.name}</span>
            <span
              class="pill category-pill"
              style:--cat-color="var(--cat-{st.category})"
            >
              <span class="dot" aria-hidden="true"></span>
              {getCategoryLabel(st.category)}
            </span>
          </div>

          {#if canManage}
            <div class="row-controls">
              <div class="reorder" role="group" aria-label="Reorder">
                <button
                  type="button"
                  class="btn-quiet btn-icon"
                  disabled={reordering ||
                    loading ||
                    creating ||
                    savingEdit ||
                    deleting ||
                    idx === 0}
                  onclick={() => handleMove(idx, "up")}
                  aria-label="Move {st.name} up"
                >
                  <Icon name="arrow-up" size={16} />
                </button>
                <button
                  type="button"
                  class="btn-quiet btn-icon"
                  disabled={reordering ||
                    loading ||
                    creating ||
                    savingEdit ||
                    deleting ||
                    idx === localStatuses.length - 1}
                  onclick={() => handleMove(idx, "down")}
                  aria-label="Move {st.name} down"
                >
                  <Icon name="arrow-down" size={16} />
                </button>
              </div>
              <button
                type="button"
                class="btn-quiet btn-icon"
                disabled={reordering}
                onclick={() => startEdit(st)}
                aria-label="Edit {st.name}"
              >
                <Icon name="pencil" size={16} />
              </button>
              <button
                type="button"
                class="btn-quiet btn-icon delete-btn"
                disabled={reordering || localStatuses.length <= 1}
                onclick={() => promptDelete(st)}
                aria-label="Delete {st.name}"
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
          {/if}
        {/if}
      </div>
    {/each}
  </div>

  <div class="dialog-actions">
    <Button onclick={onclose}>Done</Button>
  </div>
</Modal>

{#if statusToDelete}
  <Modal
    tone="danger"
    title={`Delete "${statusToDelete.name}" status`}
    description="Tasks currently assigned to this status must be safely remapped so they are never left in an orphaned state."
    onclose={cancelDelete}
  >
    {#if deleteError}
      <Feedback tone="danger">{deleteError}</Feedback>
    {/if}

    <div class="field">
      <label for="remap-target-select">Reassign active tasks to:</label>
      <Select
        id="remap-target-select"
        value={remapTargetId}
        options={localStatuses
          .filter((s) => s.id !== statusToDelete?.id)
          .map((t) => ({
            value: t.id,
            label: t.name,
            hint: getCategoryLabel(t.category),
            color: t.color,
          }))}
        onchange={(v) => (remapTargetId = v)}
      />
    </div>

    <div class="dialog-actions">
      <Button variant="quiet" disabled={deleting} onclick={cancelDelete}>
        Cancel
      </Button>
      <Button
        variant="danger"
        disabled={deleting}
        onclick={handleConfirmDelete}
      >
        {deleting ? "Reassigning…" : "Reassign & delete"}
      </Button>
    </div>
  </Modal>
{/if}

<style>
  .section-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    flex-wrap: wrap;
  }

  .count-label {
    font-size: var(--text-small);
    font-weight: 560;
    color: var(--text-muted);
  }

  .create-card {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-4);
  }

  .create-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .create-title {
    font-weight: 620;
    color: var(--text);
  }

  .status-list {
    display: grid;
    gap: var(--space-2);
  }

  .status-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 3.5rem;
    padding: var(--space-1) var(--space-2) var(--space-1) var(--space-4);
    flex-wrap: wrap;
  }

  .status-row.is-editing {
    padding: var(--space-3) var(--space-4);
  }

  .row-lead {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
    flex-wrap: wrap;
  }

  .swatch {
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 0.25rem;
    background: var(--chip-color);
    flex-shrink: 0;
  }

  .status-name {
    font-weight: 580;
    color: var(--text);
  }

  .category-pill {
    color: var(--text-secondary);
  }

  .category-pill .dot {
    background: var(--cat-color);
  }

  .row-controls,
  .reorder {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .reorder {
    padding-right: var(--space-1);
    margin-right: var(--space-1);
    border-right: var(--border-width) solid var(--line);
  }

  .delete-btn:hover:not(:disabled) {
    color: var(--danger);
    background: var(--danger-soft);
  }

  .inline-edit {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
    width: 100%;
  }

  .inline-edit > input {
    flex: 1 1 12rem;
    width: auto;
  }

  .edit-actions {
    display: flex;
    gap: var(--space-2);
    margin-left: auto;
  }
</style>
