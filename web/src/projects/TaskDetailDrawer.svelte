<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { ask, askDiscard, askDiscardTimer } from "../lib/confirm";
  import Button from "../ui/Button.svelte";
  import InputField from "../ui/InputField.svelte";
  import MarkdownEditor from "../ui/MarkdownEditor.svelte";
  import Feedback from "../ui/Feedback.svelte";
  import { trapTab } from "../lib/focus";
  import Icon from "../ui/Icon.svelte";
  import type { Task } from "./TasksView.svelte";
  import type { Project } from "./ProjectsView.svelte";
  import type { TaskStatus } from "./StatusManagerModal.svelte";
  import type { Milestone } from "./MilestoneModal.svelte";
  import { identityHue } from "../lib/identity";
  import Toast from "../ui/Toast.svelte";
  import Select, { type SelectOption } from "../ui/Select.svelte";
  import DatePicker from "../ui/DatePicker.svelte";
  import MultiPicker from "../ui/MultiPicker.svelte";
  import Avatar from "../ui/Avatar.svelte";
  import { appear, drawerIn, drawerOut, fadeIn } from "../lib/motion";
  import { relativeTime } from "../lib/identity";
  import { liveTimer } from "../lib/timer.svelte";

  export interface Label {
    id: string;
    workspace_id: string;
    project_id: string;
    name: string;
    color: string;
    created_at: string;
  }

  export interface TaskAssignee {
    task_id: string;
    user_id: string;
    username: string;
    display_name: string;
    avatar_url?: string | null;
    assigned_by?: string | null;
    created_at: string;
  }

  export interface TaskComment {
    id: string;
    workspace_id: string;
    task_id: string;
    user_id: string;
    author_name: string;
    author_username: string;
    avatar_url?: string | null;
    content: string;
    created_at: string;
    updated_at: string;
  }

  export interface TaskActivity {
    id: string;
    workspace_id: string;
    task_id: string;
    actor_id: string | null;
    actor_name: string | null;
    action: string;
    details: Record<string, unknown>;
    created_at: string;
  }

  export interface TimeLog {
    id: string;
    workspace_id: string;
    project_id: string;
    task_id: string;
    user_id: string | null;
    user_name: string;
    hours: number;
    logged_date: string;
    description: string;
    created_at: string;
    updated_at: string;
  }

  export interface WorkspaceMember {
    user_id: string;
    username: string;
    display_name: string;
    role: string;
    avatar_url?: string | null;
  }

  let {
    task,
    workspace,
    project,
    statuses = [],
    milestones = [],
    currentUserId,
    onclose,
    ontaskupdated,
    ondelete,
    siblings = [],
    onnavigate,
  }: {
    task: Task;
    workspace: { id: string; name: string; slug: string; role: string };
    project: Project;
    statuses?: TaskStatus[];
    milestones?: Milestone[];
    currentUserId?: string;
    onclose: () => void;
    ontaskupdated?: (task: Task) => void;
    /** Present when the viewer may delete tasks. */
    ondelete?: (task: Task) => void;
    /** The list the task was opened from, for previous/next. */
    siblings?: Task[];
    onnavigate?: (task: Task) => void;
  } = $props();

  // Local task state
  // svelte-ignore state_referenced_locally
  let currentTask = $state<Task>(task);
  // svelte-ignore state_referenced_locally
  let editTitle = $state(task.title);
  // svelte-ignore state_referenced_locally
  let editDescription = $state(task.description || "");
  let savingDetails = $state(false);

  function acceptTask(updated: Task) {
    const differentTask = updated.id !== currentTask.id;
    // Property/assignee refreshes must not discard unsaved long text.
    if (differentTask || editTitle === currentTask.title)
      editTitle = updated.title;
    if (differentTask || editDescription === (currentTask.description || "")) {
      editDescription = updated.description || "";
    }
    currentTask = updated;
  }

  $effect(() => {
    const incoming = task;
    untrack(() => acceptTask(incoming));
  });

  // Subtasks
  let subtasks = $state<Task[]>([]);
  let loadingSubtasks = $state(false);
  let newSubtaskTitle = $state("");
  let creatingSubtask = $state(false);

  // Comments
  let comments = $state<TaskComment[]>([]);
  let loadingComments = $state(false);
  let newCommentText = $state("");
  let postingComment = $state(false);

  // Activities
  let activities = $state<TaskActivity[]>([]);
  let loadingActivities = $state(false);

  // Time tracking
  let timeLogs = $state<TimeLog[]>([]);
  let loadingTimeLogs = $state(false);
  let newLogHours = $state("");
  let newLogDate = $state(new Date().toISOString().slice(0, 10));
  let newLogDesc = $state("");
  let loggingTime = $state(false);

  // Labels & Assignees
  let projectLabels = $state<Label[]>([]);
  let workspaceMembers = $state<WorkspaceMember[]>([]);
  let selectedLabelId = $state("");
  let selectedMemberId = $state("");

  // New Label Modal/Form
  let showCreateLabel = $state(false);
  let newLabelName = $state("");
  let newLabelColor = $state("#315b3b");
  let creatingLabel = $state(false);

  // Feedback notifications
  let feedbackMessage = $state<string | null>(null);
  let feedbackTone = $state<"success" | "danger" | "neutral">("neutral");

  let drawerElement = $state<HTMLElement | null>(null);

  const canManage = $derived(
    workspace.role === "owner" ||
      workspace.role === "admin" ||
      workspace.role === "member",
  );

  const canDeleteComment = (comment: TaskComment) =>
    workspace.role === "owner" ||
    workspace.role === "admin" ||
    comment.user_id === currentUserId;

  const canDeleteTimeLog = (log: TimeLog) =>
    workspace.role === "owner" ||
    workspace.role === "admin" ||
    log.user_id === currentUserId;

  const priorities = [
    { value: "none", label: "None" },
    { value: "low", label: "Low" },
    { value: "medium", label: "Medium" },
    { value: "high", label: "High" },
    { value: "urgent", label: "Urgent" },
  ] as const;

  const statusCategories = [
    { value: "backlog", label: "Backlog" },
    { value: "unstarted", label: "Unstarted" },
    { value: "started", label: "In progress" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
  ] as const;

  const presetColors = [
    "#315b3b",
    "#26633b",
    "#1e4d79",
    "#6b4c9a",
    "#9f302b",
    "#775300",
    "#4c544c",
  ];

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

  // Successes are transient toasts; problems stay inline until fixed.
  let toastMessage = $state<string | null>(null);

  function showNotice(msg: string, tone: "success" | "danger" | "neutral") {
    if (tone === "success") {
      toastMessage = msg;
      feedbackMessage = null;
    } else {
      feedbackMessage = msg;
      feedbackTone = tone;
    }
  }

  // Title and description save explicitly; everything else saves on change.
  const dirty = $derived(
    editTitle.trim() !== currentTask.title ||
      editDescription !== (currentTask.description || ""),
  );

  async function requestClose() {
    if (savingDetails) return;
    if (
      dirty &&
      !(await askDiscard("The title and description have not been saved."))
    ) {
      return;
    }
    onclose();
  }

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(currentTask.human_key);
      showNotice(`Copied ${currentTask.human_key}.`, "success");
    } catch {
      showNotice("Could not copy to the clipboard.", "danger");
    }
  }

  export async function loadSubtasks() {
    loadingSubtasks = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/subtasks`,
      );
      if (res.ok) {
        subtasks = await res.json();
      }
    } catch {
      // ignore network errors silently in background
    } finally {
      loadingSubtasks = false;
    }
  }

  export async function loadComments() {
    loadingComments = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/comments`,
      );
      if (res.ok) {
        const data = await res.json();
        comments = data.comments || [];
      }
    } catch {
      // ignore
    } finally {
      loadingComments = false;
    }
  }

  export async function loadActivities() {
    loadingActivities = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/activity`,
      );
      if (res.ok) {
        const data = await res.json();
        activities = data.activities || [];
      }
    } catch {
      // ignore
    } finally {
      loadingActivities = false;
    }
  }

  export async function loadTimeLogs() {
    if (!currentTask?.id) return;
    loadingTimeLogs = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/time-logs`,
      );
      if (res.ok) {
        const data = await res.json();
        timeLogs = data.time_logs || [];
      }
    } catch {
      // ignore
    } finally {
      loadingTimeLogs = false;
    }
  }

  async function handleLogTime(e: SubmitEvent) {
    e.preventDefault();
    const hrs = parseFloat(newLogHours);
    if (isNaN(hrs) || hrs <= 0) {
      showNotice("Please enter a valid number of hours.", "danger");
      return;
    }
    loggingTime = true;
    const csrf = getCsrfToken();
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/time-logs`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(csrf ? { "X-CSRF-Token": csrf } : {}),
          },
          body: JSON.stringify({
            hours: hrs,
            logged_date: newLogDate || undefined,
            description: newLogDesc.trim() || undefined,
          }),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showNotice(err?.error?.message || "Failed to log time.", "danger");
        return;
      }
      const data = await res.json();
      if (data.time_log) {
        timeLogs = [data.time_log, ...timeLogs];
        currentTask = { ...currentTask, spent_hours: data.spent_hours };
        ontaskupdated?.(currentTask);
        newLogHours = "";
        newLogDesc = "";
        showNotice("Logged time.", "success");
      }
    } catch {
      showNotice("Network error logging time.", "danger");
    } finally {
      loggingTime = false;
    }
  }

  async function handleDeleteTimeLog(logId: string) {
    if (
      !(await ask({
        title: "Delete this time log entry?",
        description:
          "Its hours leave the task total. This action cannot be undone.",
        confirm: "Delete entry",
        danger: true,
      }))
    )
      return;
    const csrf = getCsrfToken();
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/time-logs/${logId}`,
        {
          method: "DELETE",
          headers: csrf ? { "X-CSRF-Token": csrf } : {},
        },
      );
      if (res.ok) {
        const data = await res.json();
        timeLogs = timeLogs.filter((l) => l.id !== logId);
        currentTask = { ...currentTask, spent_hours: data.spent_hours };
        ontaskupdated?.(currentTask);
        showNotice("Time log removed.", "success");
      } else {
        showNotice("Failed to delete time log.", "danger");
      }
    } catch {
      showNotice("Network error deleting time log.", "danger");
    }
  }

  let stoppingLiveTimer = $state(false);

  async function handleStartLiveTimer() {
    if (!currentTask?.id) return;
    const res = await liveTimer.start({
      id: currentTask.id,
      human_key: currentTask.human_key,
      title: currentTask.title,
      project_id: project.id,
      workspace_id: workspace.id,
    });
    if (!res.ok && !res.cancelled) {
      showNotice(res.error || "Could not start the timer.", "danger");
    }
  }

  async function handleStopLiveTimer() {
    stoppingLiveTimer = true;
    const csrf = getCsrfToken();
    const res = await liveTimer.stopAndLog(csrf || "");
    stoppingLiveTimer = false;
    if (res.ok) {
      showNotice("Logged time to task.", "success");
      void loadTimeLogs();
      currentTask = { ...currentTask, spent_hours: res.spentHours };
      ontaskupdated?.(currentTask);
    } else {
      showNotice(res.error || "Failed to log time.", "danger");
    }
  }

  // ---- Dependencies -------------------------------------------------------

  interface DependencyTask {
    id: string;
    workspace_id: string;
    project_id: string;
    project_name?: string;
    project_key: string;
    task_number: number;
    human_key: string;
    title: string;
    status: string;
    status_name?: string | null;
    status_color?: string | null;
    project_archived?: boolean;
  }

  interface DependencyLink {
    id: string;
    task: DependencyTask;
    created_at: string;
  }

  let dependencies = $state<{
    blocked_by: DependencyLink[];
    blocks: DependencyLink[];
  }>({ blocked_by: [], blocks: [] });
  let loadingDependencies = $state(true);
  let dependencyError = $state("");
  let dependencyDirection = $state<"blocked_by" | "blocks">("blocked_by");
  let dependencySearch = $state("");
  let dependencyResults = $state<DependencyTask[]>([]);
  let searchingDependencies = $state(false);
  let addingDependency = $state(false);
  let removingDependencyId = $state("");
  let dependencySearchTimer: ReturnType<typeof setTimeout> | null = null;
  let dependencySearchSeq = 0;

  const dependencyDirectionOptions: SelectOption[] = [
    {
      value: "blocked_by",
      label: "is blocked by",
      description: "This task waits for the other one.",
    },
    {
      value: "blocks",
      label: "blocks",
      description: "The other task waits for this one.",
    },
  ];

  const dependencyTotal = $derived(
    dependencies.blocked_by.length + dependencies.blocks.length,
  );

  export async function loadDependencies() {
    loadingDependencies = true;
    dependencyError = "";
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/dependencies`,
        { headers: { Accept: "application/json" }, cache: "no-store" },
      );
      if (res.ok) {
        const data = await res.json();
        dependencies = {
          blocked_by: data.blocked_by || [],
          blocks: data.blocks || [],
        };
      } else {
        dependencyError =
          "Could not load dependencies. Check your access and retry.";
      }
    } catch {
      dependencyError =
        "Could not load dependencies. Check your connection and retry.";
    } finally {
      loadingDependencies = false;
    }
  }

  function dependencyStatusLabel(task: DependencyTask): string {
    if (task.status_name) return task.status_name;
    return (
      statusCategories.find((c) => c.value === task.status)?.label ??
      task.status
    );
  }

  function dependencyStatusColor(task: DependencyTask): string {
    return task.status_color || `var(--cat-${task.status})`;
  }

  function queueDependencySearch(value: string) {
    dependencySearch = value;
    if (dependencySearchTimer) clearTimeout(dependencySearchTimer);
    const term = value.trim();
    if (term.length === 0) {
      dependencyResults = [];
      searchingDependencies = false;
      return;
    }
    dependencySearchTimer = setTimeout(
      () => void searchDependencyTasks(term),
      250,
    );
  }

  async function searchDependencyTasks(term: string) {
    const seq = ++dependencySearchSeq;
    searchingDependencies = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/tasks?query=${encodeURIComponent(term)}&limit=10`,
        { headers: { Accept: "application/json" }, cache: "no-store" },
      );
      if (!res.ok) throw new Error("search failed");
      const data = await res.json();
      if (seq !== dependencySearchSeq) return;
      const linked = new Set([
        currentTask.id,
        ...dependencies.blocked_by.map((l) => l.task.id),
        ...dependencies.blocks.map((l) => l.task.id),
      ]);
      dependencyResults = (data.tasks ?? []).filter(
        (t: DependencyTask) => !linked.has(t.id),
      );
    } catch {
      if (seq === dependencySearchSeq) dependencyResults = [];
    } finally {
      if (seq === dependencySearchSeq) searchingDependencies = false;
    }
  }

  async function handleAddDependency(task: DependencyTask) {
    if (addingDependency) return;
    const csrf = getCsrfToken();
    if (!csrf) {
      showNotice(
        "Your session expired. Reload the page and sign in again.",
        "danger",
      );
      return;
    }
    addingDependency = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/dependencies`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
          },
          body: JSON.stringify({
            related_task_id: task.id,
            direction: dependencyDirection,
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        showNotice(
          data?.error?.message || "Could not link those tasks. Try again.",
          "danger",
        );
        return;
      }
      dependencySearch = "";
      dependencyResults = [];
      await loadDependencies();
      showNotice(
        dependencyDirection === "blocked_by"
          ? `This task is now blocked by ${task.human_key}.`
          : `This task now blocks ${task.human_key}.`,
        "success",
      );
    } catch {
      showNotice(
        "Could not reach the server. Check your connection and try again.",
        "danger",
      );
    } finally {
      addingDependency = false;
    }
  }

  async function handleRemoveDependency(link: DependencyLink) {
    if (removingDependencyId) return;
    const csrf = getCsrfToken();
    if (!csrf) {
      showNotice(
        "Your session expired. Reload the page and sign in again.",
        "danger",
      );
      return;
    }
    removingDependencyId = link.id;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/dependencies/${link.id}`,
        { method: "DELETE", headers: { "X-CSRF-Token": csrf } },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        showNotice(
          data?.error?.message || "Could not remove the dependency.",
          "danger",
        );
        return;
      }
      dependencies = {
        blocked_by: dependencies.blocked_by.filter((l) => l.id !== link.id),
        blocks: dependencies.blocks.filter((l) => l.id !== link.id),
      };
      showNotice(`Removed the link to ${link.task.human_key}.`, "success");
    } catch {
      showNotice(
        "Could not reach the server. The dependency is unchanged.",
        "danger",
      );
    } finally {
      removingDependencyId = "";
    }
  }

  export async function loadProjectLabels() {
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/labels`,
      );
      if (res.ok) {
        const data = await res.json();
        projectLabels = data.labels || [];
      }
    } catch {
      // ignore
    }
  }

  export async function loadWorkspaceMembers() {
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/members`,
      );
      if (res.ok) {
        const data = await res.json();
        workspaceMembers = data.members || [];
      }
    } catch {
      // ignore
    }
  }

  export async function refreshTask() {
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}`,
      );
      if (res.ok) {
        const updated = await res.json();
        acceptTask(updated);
        ontaskupdated?.(updated);
      }
    } catch {
      // ignore
    }
  }

  async function handleSaveDetails(e?: Event) {
    e?.preventDefault();
    if (savingDetails || !canManage || !dirty) return;
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      showNotice("Task title is required.", "danger");
      return;
    }

    const payload: Record<string, unknown> = {};
    if (trimmedTitle !== currentTask.title) payload.title = trimmedTitle;
    if (editDescription !== (currentTask.description || ""))
      payload.description = editDescription;
    await saveTask(payload, true);
  }

  async function saveTask(payload: Record<string, unknown>, details = false) {
    if (savingDetails || !canManage) return;
    const csrf = getCsrfToken();
    if (!csrf) {
      showNotice(
        "Your session could not be verified. Reload and try again.",
        "danger",
      );
      return;
    }
    const taskId = currentTask.id;
    savingDetails = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${taskId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      if (res.ok) {
        const updated: Task = await res.json();
        if (currentTask.id !== taskId) return;
        acceptTask(updated);
        if (details) {
          editTitle = updated.title;
          editDescription = updated.description || "";
        }
        ontaskupdated?.(updated);
        showNotice(
          details ? "Task details saved." : "Task property saved.",
          "success",
        );
        void loadActivities();
      } else {
        const err = await res.json().catch(() => null);
        showNotice(
          err?.error?.message || "Could not save the task. Try again.",
          "danger",
        );
      }
    } catch {
      showNotice("Network error. Please try again.", "danger");
    } finally {
      savingDetails = false;
    }
  }

  async function handleCreateSubtask(e: Event) {
    e.preventDefault();
    const title = newSubtaskTitle.trim();
    if (!title) return;

    const csrf = getCsrfToken();
    if (!csrf) return;

    creatingSubtask = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/{workspace.id}/projects/{project.id}/tasks/{currentTask.id}/subtasks`
          .replace("{workspace.id}", workspace.id)
          .replace("{project.id}", project.id)
          .replace("{currentTask.id}", currentTask.id),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            Accept: "application/json",
          },
          body: JSON.stringify({
            title,
            status: "unstarted",
            priority: "none",
          }),
        },
      );

      if (res.ok) {
        newSubtaskTitle = "";
        void loadSubtasks();
        void loadActivities();
        showNotice("Subtask added.", "success");
      } else {
        showNotice("Failed to add subtask.", "danger");
      }
    } catch {
      showNotice("Network error adding subtask.", "danger");
    } finally {
      creatingSubtask = false;
    }
  }

  async function handleToggleSubtaskStatus(subtask: Task) {
    const csrf = getCsrfToken();
    if (!csrf) return;

    const nextStatus =
      subtask.status === "completed" ? "unstarted" : "completed";
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${subtask.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            Accept: "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      if (res.ok) {
        subtasks = subtasks.map((s) =>
          s.id === subtask.id ? { ...s, status: nextStatus } : s,
        );
        void loadActivities();
      }
    } catch {
      showNotice("Could not toggle subtask status.", "danger");
    }
  }

  async function handlePostComment(e: Event) {
    e.preventDefault();
    const content = newCommentText.trim();
    if (!content) return;

    const csrf = getCsrfToken();
    if (!csrf) return;

    postingComment = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/comments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            Accept: "application/json",
          },
          body: JSON.stringify({ content }),
        },
      );

      if (res.ok) {
        newCommentText = "";
        void loadComments();
        void loadActivities();
        showNotice("Comment posted.", "success");
      } else {
        showNotice("Failed to post comment.", "danger");
      }
    } catch {
      showNotice("Network error posting comment.", "danger");
    } finally {
      postingComment = false;
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (
      !(await ask({
        title: "Delete this comment?",
        description: "This action cannot be undone.",
        confirm: "Delete comment",
        danger: true,
      }))
    )
      return;
    const csrf = getCsrfToken();
    if (!csrf) return;

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/comments/${commentId}`,
        {
          method: "DELETE",
          headers: { "X-CSRF-Token": csrf },
        },
      );
      if (res.ok) {
        comments = comments.filter((c) => c.id !== commentId);
        showNotice("Comment deleted.", "success");
      }
    } catch {
      showNotice("Could not delete comment.", "danger");
    }
  }

  async function handleAttachLabel(labelId: string) {
    selectedLabelId = labelId;
    if (!selectedLabelId) return;
    const csrf = getCsrfToken();
    if (!csrf) return;

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/labels`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
          },
          body: JSON.stringify({ label_id: selectedLabelId }),
        },
      );
      if (res.ok) {
        selectedLabelId = "";
        void refreshTask();
        void loadActivities();
      }
    } catch {
      showNotice("Could not attach label.", "danger");
    }
  }

  async function handleDetachLabel(labelId: string) {
    const csrf = getCsrfToken();
    if (!csrf) return;

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/labels/${labelId}`,
        {
          method: "DELETE",
          headers: { "X-CSRF-Token": csrf },
        },
      );
      if (res.ok) {
        void refreshTask();
        void loadActivities();
      }
    } catch {
      showNotice("Could not remove label.", "danger");
    }
  }

  async function handleCreateAndAttachLabel(e?: Event, typed?: string) {
    e?.preventDefault();
    if (typed) {
      newLabelName = typed;
      newLabelColor = presetColors[projectLabels.length % presetColors.length];
    }
    const name = newLabelName.trim();
    if (!name) return;

    const csrf = getCsrfToken();
    if (!csrf) return;

    creatingLabel = true;
    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/labels`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
            Accept: "application/json",
          },
          body: JSON.stringify({ name, color: newLabelColor }),
        },
      );

      if (res.ok) {
        const newLabel: Label = await res.json();
        projectLabels = [...projectLabels, newLabel];
        newLabelName = "";
        showCreateLabel = false;
        // Attach immediately to this task
        await fetch(
          `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/labels`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-CSRF-Token": csrf,
            },
            body: JSON.stringify({ label_id: newLabel.id }),
          },
        );
        void refreshTask();
        void loadActivities();
      } else {
        const err = await res.json().catch(() => null);
        showNotice(err?.error?.message || "Failed to create label.", "danger");
      }
    } catch {
      showNotice("Network error creating label.", "danger");
    } finally {
      creatingLabel = false;
    }
  }

  async function handleAssignUser(userId: string) {
    selectedMemberId = userId;
    if (!selectedMemberId) return;
    const csrf = getCsrfToken();
    if (!csrf) return;

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/assignees`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf,
          },
          body: JSON.stringify({ user_id: selectedMemberId }),
        },
      );
      if (res.ok) {
        selectedMemberId = "";
        void refreshTask();
        void loadActivities();
      }
    } catch {
      showNotice("Could not assign user.", "danger");
    }
  }

  async function handleUnassignUser(userId: string) {
    const csrf = getCsrfToken();
    if (!csrf) return;

    try {
      const res = await fetch(
        `/api/v1/workspaces/${workspace.id}/projects/${project.id}/tasks/${currentTask.id}/assignees/${userId}`,
        {
          method: "DELETE",
          headers: { "X-CSRF-Token": csrf },
        },
      );
      if (res.ok) {
        void refreshTask();
        void loadActivities();
      }
    } catch {
      showNotice("Could not unassign user.", "danger");
    }
  }

  // Previous / next within the list the task was opened from.
  const position = $derived(siblings.findIndex((t) => t.id === currentTask.id));
  const prevTask = $derived(position > 0 ? siblings[position - 1] : null);
  const nextTask = $derived(
    position >= 0 && position < siblings.length - 1
      ? siblings[position + 1]
      : null,
  );

  async function navigate(target: Task | null) {
    if (!target || !onnavigate || savingDetails) return;
    if (
      dirty &&
      !(await askDiscard("The title and description have not been saved."))
    ) {
      return;
    }
    onnavigate(target);
  }

  function handleKeydown(e: KeyboardEvent) {
    const overlay = document.querySelector(".scrim, .menu, .picker");
    if (e.key === "Escape" && !overlay) {
      requestClose();
      return;
    }
    const el = e.target as HTMLElement | null;
    const typing =
      el &&
      (el.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
    if (typing || overlay || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "k") navigate(prevTask);
    else if (e.key === "j") navigate(nextTask);
  }

  // Comments, subtasks and history follow the task being shown.
  $effect(() => {
    void currentTask.id;
    untrack(() => {
      void loadSubtasks();
      void loadComments();
      void loadActivities();
      void loadTimeLogs();
      void loadDependencies();
      dependencySearch = "";
      dependencyResults = [];
      dependencySearchSeq += 1;
    });
  });

  const statusOptions = $derived<SelectOption[]>(
    statuses.length > 0
      ? statuses.map((s) => ({ value: s.id, label: s.name, color: s.color }))
      : statusCategories.map((c) => ({
          value: c.value,
          label: c.label,
          color: `var(--cat-${c.value})`,
        })),
  );

  const priorityOptions: SelectOption[] = [
    { value: "none", label: "No priority", color: "var(--line-strong)" },
    { value: "low", label: "Low", color: "var(--success)" },
    { value: "medium", label: "Medium", color: "var(--warning)" },
    { value: "high", label: "High", color: "var(--danger)" },
    {
      value: "urgent",
      label: "Urgent",
      icon: "alert-triangle",
      color: "var(--danger)",
    },
  ];

  // Keep Tab inside the drawer while it is open.
  function trapFocus(e: KeyboardEvent) {
    if (drawerElement) trapTab(e, drawerElement);
  }

  // Available labels not yet attached
  const availableLabels = $derived(
    projectLabels.filter(
      (pl) => !currentTask.labels?.some((tl) => tl.id === pl.id),
    ),
  );

  // Available members not yet assigned
  const availableMembers = $derived(
    workspaceMembers.filter(
      (m) => !currentTask.assignees?.some((a) => a.user_id === m.user_id),
    ),
  );

  // Subtask progress
  const completedSubtasks = $derived(
    subtasks.filter((s) => s.status === "completed").length,
  );
  const subtasksPercent = $derived(
    subtasks.length > 0
      ? Math.round((completedSubtasks / subtasks.length) * 100)
      : 0,
  );

  function getInitials(name?: string | null): string {
    if (!name) return "?";
    return (
      name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?"
    );
  }

  onMount(() => {
    void loadProjectLabels();
    void loadWorkspaceMembers();

    const unregTimer = liveTimer.onLog((taskId, spent) => {
      if (currentTask?.id === taskId) {
        currentTask = { ...currentTask, spent_hours: spent };
        void loadTimeLogs();
      }
    });

    // Move focus into the drawer, and give it back to the opener on close.
    const opener = document.activeElement as HTMLElement | null;
    drawerElement?.focus();
    return () => {
      unregTimer();
      if (dependencySearchTimer) clearTimeout(dependencySearchTimer);
      if (opener && document.contains(opener)) opener.focus();
    };
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="drawer-backdrop"
  onclick={(e) => {
    if (e.target === e.currentTarget) requestClose();
  }}
  role="presentation"
  in:fadeIn|global={{ duration: 300 }}
  out:fadeIn|global={{ duration: 260 }}
>
  <div
    class="drawer-panel"
    bind:this={drawerElement}
    role="dialog"
    aria-modal="true"
    aria-labelledby="drawer-heading"
    tabindex="-1"
    onkeydown={trapFocus}
    in:drawerIn|global
    out:drawerOut|global
  >
    <header class="drawer-header">
      <div class="header-left">
        {#if onnavigate && siblings.length > 1}
          <div class="stepper" role="group" aria-label="Task navigation">
            <button
              type="button"
              class="btn-quiet btn-icon step-btn"
              disabled={!prevTask}
              onclick={() => navigate(prevTask)}
              aria-label="Previous task"
              title="Previous task (K)"
            >
              <Icon name="arrow-up" size={16} />
            </button>
            <button
              type="button"
              class="btn-quiet btn-icon step-btn"
              disabled={!nextTask}
              onclick={() => navigate(nextTask)}
              aria-label="Next task"
              title="Next task (J)"
            >
              <Icon name="arrow-down" size={16} />
            </button>
            <span class="step-count num" aria-hidden="true"
              >{position + 1} / {siblings.length}</span
            >
          </div>
        {/if}
        <nav class="crumbs" aria-label="Task location">
          <span class="project-title">{project.name}</span>
          <Icon name="chevron-right" size={14} class="crumb-sep" />
          <h2 id="drawer-heading" class="drawer-title">
            <span class="key human-key">{currentTask.human_key}</span>
            <span class="visually-hidden">: {currentTask.title}</span>
          </h2>
        </nav>
      </div>
      <div class="header-actions">
        <button
          type="button"
          class="btn-quiet btn-icon"
          onclick={copyKey}
          aria-label="Copy task key {currentTask.human_key}"
          title="Copy task key"
        >
          <Icon name="copy" size={17} />
        </button>
        {#if ondelete}
          <button
            type="button"
            class="btn-quiet btn-icon header-delete"
            onclick={() => ondelete?.(currentTask)}
            aria-label="Delete task {currentTask.human_key}"
            title="Delete task"
          >
            <Icon name="trash" size={17} />
          </button>
        {/if}
        <span class="header-divider" aria-hidden="true"></span>
        <button
          type="button"
          class="btn-quiet btn-icon"
          onclick={requestClose}
          aria-label="Close task details"
          title="Close (Esc)"
        >
          <Icon name="close" size={18} />
        </button>
      </div>
    </header>

    {#if feedbackMessage}
      <div class="drawer-feedback">
        <Feedback tone={feedbackTone}>{feedbackMessage}</Feedback>
      </div>
    {/if}

    <div class="drawer-body">
      <div class="drawer-main">
        {#key currentTask.id}
          <form onsubmit={handleSaveDetails} class="doc" in:appear>
            <label for="detail-title" class="visually-hidden">Title</label>
            <textarea
              id="detail-title"
              class="title-input"
              bind:value={editTitle}
              readonly={!canManage}
              disabled={savingDetails}
              required
              rows="1"
              onkeydown={(e) => {
                // A title is one line: Enter saves instead of breaking it.
                if (e.key === "Enter") {
                  e.preventDefault();
                  (e.currentTarget.form as HTMLFormElement).requestSubmit();
                }
              }}></textarea>

            <MarkdownEditor
              id="detail-desc"
              bind:value={editDescription}
              readonly={!canManage}
              disabled={savingDetails}
            />

            <div class="save-row">
              {#if dirty}
                <div class="save-bar" in:appear>
                  <span class="unsaved" aria-live="polite">Unsaved changes</span
                  >
                  <Button
                    variant="quiet"
                    disabled={savingDetails}
                    onclick={() => {
                      editTitle = currentTask.title;
                      editDescription = currentTask.description || "";
                    }}
                  >
                    {#snippet children()}Discard{/snippet}
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={savingDetails}
                  >
                    {#snippet children()}{savingDetails
                        ? "Saving…"
                        : "Save details"}{/snippet}
                  </Button>
                </div>
              {:else}
                <span class="saved-note" in:fadeIn>
                  <Icon name="check" size={14} />
                  All changes saved
                </span>
              {/if}
            </div>
          </form>
        {/key}

        <section class="block" aria-labelledby="subtasks-heading">
          <div class="block-head">
            <h3 id="subtasks-heading">Subtasks</h3>
            {#if subtasks.length > 0}
              <span class="count-pill num">
                {completedSubtasks}/{subtasks.length} ({subtasksPercent}%)
              </span>
              <span
                class="mini-progress"
                role="progressbar"
                aria-label="Subtasks completed"
                aria-valuenow={subtasksPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style:width="{subtasksPercent}%"></span>
              </span>
            {/if}
          </div>

          <div class="subtasks inset">
            {#if subtasks.length > 0}
              <ul class="subtask-list" role="list">
                {#each subtasks as sub, i (sub.id)}
                  <li
                    class="subtask-row"
                    class:completed={sub.status === "completed"}
                    in:appear
                  >
                    <label class="check">
                      <input
                        type="checkbox"
                        class="round-check"
                        checked={sub.status === "completed"}
                        onchange={() => handleToggleSubtaskStatus(sub)}
                        aria-label="Mark {sub.human_key} as {sub.status ===
                        'completed'
                          ? 'unstarted'
                          : 'completed'}"
                      />
                      <span class="key">{sub.human_key}</span>
                    </label>
                    <span class="subtask-title">{sub.title}</span>
                    {#if sub.priority !== "none"}
                      <span class="priority" data-priority={sub.priority}>
                        {sub.priority}
                      </span>
                    {/if}
                  </li>
                {/each}
              </ul>
            {:else if !loadingSubtasks}
              <p class="empty-note">
                Break this task into smaller steps. Each subtask gets its own
                key.
              </p>
            {/if}

            {#if canManage}
              <form onsubmit={handleCreateSubtask} class="add-row">
                <Icon name="plus" size={16} class="add-icon" />
                <input
                  type="text"
                  bind:value={newSubtaskTitle}
                  placeholder="New subtask title…"
                  aria-label="New subtask title"
                />
                <Button
                  type="submit"
                  variant="quiet"
                  disabled={creatingSubtask || !newSubtaskTitle.trim()}
                >
                  {#snippet children()}{creatingSubtask
                      ? "Adding…"
                      : "Add subtask"}{/snippet}
                </Button>
              </form>
            {/if}
          </div>
        </section>

        <section class="block" aria-labelledby="time-tracking-heading">
          <div class="block-head">
            <h3 id="time-tracking-heading">Time Tracking</h3>
            {#if (currentTask.spent_hours ?? 0) > 0}
              <span class="count-pill num"
                >{(currentTask.spent_hours ?? 0).toFixed(2)}h</span
              >
            {/if}
          </div>

          <div class="time-tracking-block inset">
            {#if canManage}
              <div
                class="live-timer-card {liveTimer.active?.taskId ===
                currentTask.id
                  ? 'active'
                  : ''}"
              >
                {#if liveTimer.active?.taskId === currentTask.id}
                  <div class="live-timer-header">
                    <div class="live-timer-badge">
                      <span class="live-pulse-dot" aria-hidden="true"></span>
                      <span>Live timer running</span>
                    </div>
                    <div class="live-timer-display num">
                      {liveTimer.formattedDuration}
                    </div>
                  </div>
                  <div class="live-timer-actions">
                    <input
                      type="text"
                      class="live-timer-note"
                      placeholder="What are you working on? (optional)"
                      value={liveTimer.active.description}
                      oninput={(e) =>
                        liveTimer.setDescription(e.currentTarget.value)}
                      aria-label="Timer note"
                    />
                    <div class="live-timer-btns">
                      <Button
                        variant="primary"
                        onclick={handleStopLiveTimer}
                        disabled={stoppingLiveTimer || liveTimer.saving}
                      >
                        {#snippet children()}
                          <Icon name="stop" size={14} />
                          <span
                            >{stoppingLiveTimer
                              ? "Saving…"
                              : "Stop & Log time"}</span
                          >
                        {/snippet}
                      </Button>
                      <Button
                        variant="quiet"
                        onclick={async () => {
                          if (await askDiscardTimer()) {
                            const res = await liveTimer.discard();
                            if (!res.ok)
                              showNotice(
                                res.error || "Could not discard the timer.",
                                "danger",
                              );
                          }
                        }}
                        disabled={stoppingLiveTimer || liveTimer.saving}
                      >
                        {#snippet children()}
                          <span>Discard</span>
                        {/snippet}
                      </Button>
                    </div>
                  </div>
                {:else if liveTimer.active}
                  <div class="live-timer-running-other">
                    <span class="other-note">
                      Timer running on <strong
                        >{liveTimer.active.taskHumanKey}</strong
                      >
                      ({liveTimer.formattedDuration})
                    </span>
                    <Button variant="quiet" onclick={handleStartLiveTimer}>
                      {#snippet children()}
                        <Icon name="play" size={14} />
                        <span>Switch timer here</span>
                      {/snippet}
                    </Button>
                  </div>
                {:else}
                  <div class="live-timer-idle">
                    <Button variant="secondary" onclick={handleStartLiveTimer}>
                      {#snippet children()}
                        <Icon name="play" size={14} />
                        <span>Start live timer</span>
                      {/snippet}
                    </Button>
                    <span class="idle-hint"
                      >Tracks elapsed time live until stopped.</span
                    >
                  </div>
                {/if}
              </div>
            {/if}

            {#if timeLogs.length > 0}
              <ul class="time-log-list" role="list">
                {#each timeLogs as log (log.id)}
                  <li class="inset time-log-row" in:appear>
                    <div class="time-log-meta">
                      <span class="time-log-user"
                        >{log.user_name || "Member"}</span
                      >
                      <span class="time-log-date">{log.logged_date}</span>
                    </div>
                    {#if log.description}
                      <span class="time-log-desc">{log.description}</span>
                    {/if}
                    <div class="time-log-right">
                      <span class="time-log-hours num"
                        >{Number(log.hours).toFixed(2)}h</span
                      >
                      {#if canDeleteTimeLog(log)}
                        <button
                          type="button"
                          class="chip-remove"
                          onclick={() => handleDeleteTimeLog(log.id)}
                          aria-label="Delete time entry"
                          title="Delete entry"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      {/if}
                    </div>
                  </li>
                {/each}
              </ul>
            {:else if !loadingTimeLogs}
              <p class="empty-note">
                No time logged on this task yet. Record hours spent below.
              </p>
            {/if}

            {#if canManage}
              <form onsubmit={handleLogTime} class="add-time-form">
                <div class="time-inputs">
                  <div class="time-field-hours">
                    <input
                      type="number"
                      step="0.25"
                      min="0.01"
                      max="240"
                      bind:value={newLogHours}
                      placeholder="Hours (e.g. 1.5)"
                      aria-label="Hours spent"
                      required
                    />
                  </div>
                  <div class="time-field-date">
                    <DatePicker
                      id="log-time-date"
                      variant="chip"
                      label="Date"
                      value={newLogDate}
                      onchange={(v) =>
                        (newLogDate =
                          v || new Date().toISOString().slice(0, 10))}
                    />
                  </div>
                  <div class="time-field-desc">
                    <input
                      type="text"
                      bind:value={newLogDesc}
                      placeholder="Work description (optional)…"
                      aria-label="Work description"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  variant="quiet"
                  disabled={loggingTime || !newLogHours}
                >
                  {#snippet children()}{loggingTime
                      ? "Logging…"
                      : "Log time"}{/snippet}
                </Button>
              </form>
            {/if}
          </div>
        </section>

        <section class="block" aria-labelledby="dependencies-heading">
          <div class="block-head">
            <h3 id="dependencies-heading">Dependencies</h3>
            {#if dependencyTotal > 0}
              <span class="count-pill num">{dependencyTotal}</span>
            {/if}
          </div>

          <div class="dependencies inset">
            {#snippet dependencyList(
              links: DependencyLink[],
              emptyText: string,
              removeLabel: (task: DependencyTask) => string,
            )}
              {#if links.length === 0}
                <p class="empty-note">{emptyText}</p>
              {:else}
                <ul class="dep-list" role="list">
                  {#each links as link (link.id)}
                    <li class="dep-row" in:appear>
                      <span class="dep-key num">{link.task.human_key}</span>
                      <span class="dep-title">{link.task.title}</span>
                      {#if link.task.project_id !== project.id}
                        <span class="dep-project"
                          >{link.task.project_name ||
                            link.task.project_key}</span
                        >
                      {/if}
                      {#if link.task.project_archived}
                        <span class="dep-project">Archived project</span>
                      {/if}
                      <span class="status-chip dep-status">
                        <span
                          class="dot"
                          style:--status-color={dependencyStatusColor(
                            link.task,
                          )}
                        ></span>
                        {dependencyStatusLabel(link.task)}
                      </span>
                      {#if canManage}
                        <button
                          type="button"
                          class="chip-remove"
                          onclick={() => handleRemoveDependency(link)}
                          disabled={removingDependencyId === link.id}
                          aria-label={removeLabel(link.task)}
                          title="Remove dependency"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      {/if}
                    </li>
                  {/each}
                </ul>
              {/if}
            {/snippet}

            {#if loadingDependencies}
              <Feedback announcement="status">Loading dependencies…</Feedback>
            {:else if dependencyError}
              <Feedback tone="danger" announcement="alert">
                {dependencyError}
                <Button variant="quiet" onclick={loadDependencies}>
                  {#snippet children()}Retry{/snippet}
                </Button>
              </Feedback>
            {:else}
              <div class="dep-group">
                <h4 class="dep-heading">Blocked by</h4>
                {@render dependencyList(
                  dependencies.blocked_by,
                  "Nothing blocks this task.",
                  (task) => `Remove blocker ${task.human_key}`,
                )}
              </div>
              <div class="dep-group">
                <h4 class="dep-heading">Blocks</h4>
                {@render dependencyList(
                  dependencies.blocks,
                  "This task blocks nothing.",
                  (task) => `Remove blocked task ${task.human_key}`,
                )}
              </div>
            {/if}

            {#if canManage}
              <div class="dep-add">
                <div class="dep-controls">
                  <div class="dep-field dep-field-direction">
                    <label for="dep-direction">Link a task that</label>
                    <Select
                      id="dep-direction"
                      variant="field"
                      label="Relationship"
                      value={dependencyDirection}
                      options={dependencyDirectionOptions}
                      onchange={(v) =>
                        (dependencyDirection = v as "blocked_by" | "blocks")}
                    />
                  </div>
                  <div class="dep-field dep-field-search">
                    <label for="dep-search">Search tasks</label>
                    <input
                      id="dep-search"
                      type="search"
                      value={dependencySearch}
                      placeholder="Title or key, e.g. CORE-12"
                      autocomplete="off"
                      oninput={(e) =>
                        queueDependencySearch(e.currentTarget.value)}
                    />
                  </div>
                </div>

                {#if searchingDependencies}
                  <p class="empty-note" role="status">Searching…</p>
                {:else if dependencySearch.trim() && dependencyResults.length === 0}
                  <p class="empty-note">
                    No matching tasks. Try a title or key.
                  </p>
                {:else if dependencyResults.length > 0}
                  <ul class="dep-results" role="list">
                    {#each dependencyResults as task (task.id)}
                      <li>
                        <button
                          type="button"
                          class="dep-result"
                          onclick={() => handleAddDependency(task)}
                          disabled={addingDependency ||
                            removingDependencyId !== ""}
                        >
                          <span class="dep-key num">{task.human_key}</span>
                          <span class="dep-title">{task.title}</span>
                          <span class="dep-project">{task.project_key}</span>
                          <Icon name="plus" size={14} />
                        </button>
                      </li>
                    {/each}
                  </ul>
                {/if}
              </div>
            {/if}
          </div>
        </section>

        <section class="block" aria-labelledby="comments-heading">
          <div class="block-head">
            <h3 id="comments-heading">Discussion</h3>
            {#if comments.length > 0}
              <span class="count-pill num">{comments.length}</span>
            {/if}
          </div>

          <div class="comments">
            {#if comments.length === 0 && !loadingComments}
              <p class="empty-note">
                No comments yet. Start the conversation below.
              </p>
            {:else}
              {#each comments as comment, i (comment.id)}
                <article class="comment" in:appear>
                  <Avatar
                    id={comment.user_id}
                    name={comment.author_name}
                    avatarUrl={comment.avatar_url}
                  />
                  <div class="comment-main">
                    <div class="comment-header">
                      <span class="author-name">{comment.author_name}</span>
                      <span class="author-handle"
                        >@{comment.author_username}</span
                      >
                      <time
                        class="comment-time"
                        datetime={comment.created_at}
                        title={new Date(comment.created_at).toLocaleString()}
                      >
                        {relativeTime(comment.created_at)}
                      </time>
                      {#if canDeleteComment(comment)}
                        <button
                          type="button"
                          class="btn-quiet btn-icon comment-delete"
                          onclick={() => handleDeleteComment(comment.id)}
                          title="Delete comment"
                          aria-label="Delete comment by {comment.author_name}"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      {/if}
                    </div>
                    <p class="comment-body inset">{comment.content}</p>
                  </div>
                </article>
              {/each}
            {/if}
          </div>

          <form onsubmit={handlePostComment} class="composer inset">
            <textarea
              bind:value={newCommentText}
              rows="2"
              placeholder="Leave a comment, update, or question…"
              aria-label="Write a comment"
              onkeydown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  (e.currentTarget.form as HTMLFormElement).requestSubmit();
                }
              }}></textarea>
            <div class="composer-actions">
              <span class="note composer-hint">
                <kbd>Ctrl</kbd> <kbd>Enter</kbd> to post
              </span>
              <Button
                type="submit"
                variant="primary"
                disabled={postingComment || !newCommentText.trim()}
              >
                {#snippet children()}{postingComment
                    ? "Posting…"
                    : "Post comment"}{/snippet}
              </Button>
            </div>
          </form>
        </section>
      </div>

      <aside class="drawer-sidebar" aria-label="Task attributes">
        <h3 class="side-title">Properties</h3>
        <dl class="props">
          <div class="prop">
            <dt><label for="detail-status">Status</label></dt>
            <dd>
              <Select
                id="detail-status"
                variant="chip"
                value={statuses.length > 0
                  ? currentTask.status_id || ""
                  : currentTask.status}
                disabled={savingDetails || !canManage}
                options={statusOptions}
                onchange={(v) => {
                  void saveTask(
                    statuses.length > 0 ? { status_id: v } : { status: v },
                  );
                }}
              />
            </dd>
          </div>

          <div class="prop">
            <dt><label for="detail-priority">Priority</label></dt>
            <dd>
              <Select
                id="detail-priority"
                variant="chip"
                value={currentTask.priority}
                disabled={savingDetails || !canManage}
                options={priorityOptions}
                onchange={(v) => {
                  void saveTask({ priority: v });
                }}
              />
            </dd>
          </div>

          <div class="prop">
            <dt><span id="due-label">Due date</span></dt>
            <dd>
              <DatePicker
                id="detail-due-date"
                variant="chip"
                label="Due date"
                placeholder="No due date"
                value={currentTask.due_date || ""}
                disabled={savingDetails || !canManage}
                onchange={(v) => {
                  void saveTask({ due_date: v || null });
                }}
              />
            </dd>
          </div>

          <div class="prop">
            <dt><label for="detail-milestone">Milestone</label></dt>
            <dd>
              <Select
                id="detail-milestone"
                variant="chip"
                value={currentTask.milestone_id || ""}
                disabled={savingDetails || !canManage}
                options={[
                  { value: "", label: "No milestone", icon: "flag" },
                  ...milestones.map((m) => ({
                    value: m.id,
                    label: m.title,
                    icon: "flag" as const,
                    hint: m.status === "closed" ? "Closed" : undefined,
                  })),
                ]}
                onchange={(v) => {
                  void saveTask({ milestone_id: v || null });
                }}
              />
            </dd>
          </div>

          <div class="prop">
            <dt><span id="detail-time-spent-label">Logged time</span></dt>
            <dd>
              <span
                class="time-spent-badge"
                aria-labelledby="detail-time-spent-label"
              >
                <Icon name="clock" size={13} />
                <span>{(currentTask.spent_hours ?? 0).toFixed(2)}h</span>
              </span>
            </dd>
          </div>

          <div class="prop prop-stack" aria-labelledby="assignees-heading">
            <dt><span id="assignees-heading">Assignees</span></dt>
            <dd class="chips">
              {#each currentTask.assignees ?? [] as a (a.user_id)}
                <span class="person-chip" in:appear>
                  <Avatar
                    id={a.user_id}
                    name={a.display_name}
                    avatarUrl={a.avatar_url}
                    size="sm"
                  />
                  <span class="person-name">{a.display_name}</span>
                  {#if canManage}
                    <button
                      type="button"
                      class="chip-remove"
                      onclick={() => handleUnassignUser(a.user_id)}
                      title="Remove {a.display_name}"
                      aria-label="Remove {a.display_name}"
                    >
                      <Icon name="close" size={12} />
                    </button>
                  {/if}
                </span>
              {:else}
                <span class="meta-empty">Unassigned</span>
              {/each}
              {#if canManage}
                <MultiPicker
                  label="Assign a workspace member"
                  searchLabel="Search members"
                  emptyText="No members match"
                  items={workspaceMembers.map((m) => ({
                    value: m.user_id,
                    label: m.display_name,
                    sub: `@${m.username}`,
                    hue: identityHue(m.user_id),
                    initials: getInitials(m.display_name),
                    avatarUrl: m.avatar_url,
                  }))}
                  selected={(currentTask.assignees ?? []).map((a) => a.user_id)}
                  ontoggle={(id, on) =>
                    on ? handleAssignUser(id) : handleUnassignUser(id)}
                />
              {/if}
            </dd>
          </div>

          <div class="prop prop-stack" aria-labelledby="labels-heading">
            <dt><span id="labels-heading">Labels</span></dt>
            <dd class="chips">
              {#each currentTask.labels ?? [] as l (l.id)}
                <span
                  class="label-badge label-chip"
                  style:--badge-color={l.color}
                  title="Label: {l.name}"
                  in:appear
                >
                  <span class="dot" aria-hidden="true"></span>
                  <span>{l.name}</span>
                  {#if canManage}
                    <button
                      type="button"
                      class="chip-remove"
                      onclick={() => handleDetachLabel(l.id)}
                      title="Detach {l.name}"
                      aria-label="Detach {l.name}"
                    >
                      <Icon name="close" size={12} />
                    </button>
                  {/if}
                </span>
              {:else}
                <span class="meta-empty">No labels</span>
              {/each}
              {#if canManage}
                <MultiPicker
                  label="Add a label"
                  searchLabel="Search or create a label"
                  emptyText="Type to create a label"
                  createLabel={(q) => `Create label “${q}”`}
                  items={projectLabels.map((l) => ({
                    value: l.id,
                    label: l.name,
                    color: l.color,
                  }))}
                  selected={(currentTask.labels ?? []).map((l) => l.id)}
                  ontoggle={(id, on) =>
                    on ? handleAttachLabel(id) : handleDetachLabel(id)}
                  oncreate={(name) =>
                    handleCreateAndAttachLabel(undefined, name)}
                />
              {/if}
            </dd>
          </div>
        </dl>

        <dl class="meta">
          <div>
            <dt>Created</dt>
            <dd title={new Date(currentTask.created_at).toLocaleString()}>
              {relativeTime(currentTask.created_at)}
            </dd>
          </div>
          <div>
            <dt>Updated</dt>
            <dd title={new Date(currentTask.updated_at).toLocaleString()}>
              {relativeTime(currentTask.updated_at)}
            </dd>
          </div>
        </dl>

        <div class="activity" aria-labelledby="activity-heading">
          <h3 id="activity-heading" class="side-title">Activity</h3>
          {#if activities.length === 0 && !loadingActivities}
            <p class="meta-empty">No activity recorded</p>
          {:else}
            <ol class="timeline" role="list">
              {#each activities as act, i (act.id)}
                <li class="timeline-item" in:appear>
                  <span class="timeline-marker" aria-hidden="true"></span>
                  <div class="timeline-content">
                    <span class="timeline-action">
                      <strong>{act.actor_name || "System"}</strong>
                      {#if act.action === "task.created"}
                        created this task
                      {:else if act.action === "task.status_changed"}
                        updated status to {act.details?.status || "new status"}
                      {:else if act.action === "task.priority_changed"}
                        set priority to {act.details?.priority ||
                          "new priority"}
                      {:else if act.action === "task.milestone_changed"}
                        {#if act.details?.milestone_id}
                          updated milestone
                        {:else}
                          cleared milestone
                        {/if}
                      {:else if act.action === "label.attached"}
                        attached label "{act.details?.name || ""}"
                      {:else if act.action === "label.detached"}
                        removed a label
                      {:else if act.action === "user.assigned"}
                        assigned {act.details?.display_name || "member"}
                      {:else if act.action === "user.unassigned"}
                        unassigned a member
                      {:else if act.action === "subtask.created"}
                        added subtask "{act.details?.title || ""}"
                      {:else if act.action === "comment.added"}
                        added a comment
                      {:else if act.action === "dependency.added"}
                        linked {act.details?.task_key || "a task"} as a blocker
                      {:else if act.action === "dependency.removed"}
                        removed the link to {act.details?.task_key || "a task"}
                      {:else}
                        {act.action}
                      {/if}
                    </span>
                    <time
                      class="timeline-date"
                      datetime={act.created_at}
                      title={new Date(act.created_at).toLocaleString()}
                    >
                      {relativeTime(act.created_at)}
                    </time>
                  </div>
                </li>
              {/each}
            </ol>
          {/if}
        </div>
      </aside>
    </div>
  </div>
</div>

<Toast message={toastMessage} onclear={() => (toastMessage = null)} />

<style>
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--layer-overlay);
    display: flex;
    justify-content: flex-end;
    background: var(--drawer-scrim);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
  }

  .drawer-panel {
    width: var(--drawer-width);
    height: 100%;
    display: flex;
    flex-direction: column;
    background:
      var(--card-fill) padding-box,
      var(--card-edge) border-box;
    border: var(--border-width) solid transparent;
    border-right: 0;
    border-radius: var(--radius-xl) 0 0 var(--radius-xl);
    box-shadow: var(--shadow-modal);
    outline: none;
    overflow: hidden;
  }

  /* ── Header ──────────────────────────────────────────────────── */
  .drawer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 3.75rem;
    padding: var(--space-2) var(--space-3) var(--space-2) var(--space-4);
    padding-top: max(var(--space-2), env(safe-area-inset-top));
    border-bottom: var(--border-width) solid var(--line);
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }

  .stepper {
    display: flex;
    align-items: center;
    gap: 2px;
    padding-right: var(--space-3);
    border-right: var(--border-width) solid var(--line);
  }

  .step-btn {
    width: 2.25rem;
    min-height: 2.25rem;
  }

  .step-count {
    margin-left: var(--space-1);
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .crumbs {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }

  .crumbs :global(.crumb-sep) {
    color: var(--text-muted);
    opacity: 0.7;
  }

  .project-title {
    font-size: var(--text-small);
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .drawer-title {
    font-size: var(--text-small);
  }

  .human-key {
    font-size: var(--text-small);
    color: var(--text);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .header-divider {
    width: 1px;
    height: 1.25rem;
    margin: 0 var(--space-1);
    background: var(--line-strong);
  }

  .header-delete:hover:not(:disabled) {
    color: var(--danger);
    background: var(--danger-soft);
  }

  .drawer-feedback {
    padding: var(--space-3) var(--space-6) 0;
  }

  /* ── Body ────────────────────────────────────────────────────── */
  .drawer-body {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 19rem;
    overflow: hidden;
  }

  .drawer-main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    align-content: start;
    gap: var(--space-8);
    padding: var(--space-6) var(--space-8) var(--space-10);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  /* The task reads like a document, not a form. */
  .doc {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    gap: var(--space-2);
  }

  .title-input {
    width: calc(100% + var(--space-6));
    margin: 0 calc(var(--space-3) * -1);
    padding: var(--space-2) var(--space-3);
    border: var(--border-width) solid transparent;
    border-radius: var(--radius-sm);
    background: transparent;
    resize: none;
    field-sizing: content;
    transition:
      background-color var(--transition-fast),
      border-color var(--transition-fast);
  }

  .title-input {
    min-height: 3rem;
    font-size: 1.625rem;
    font-weight: 520;
    letter-spacing: -0.025em;
    line-height: 1.25;
    color: var(--text);
  }

  .title-input:hover:not(:focus) {
    background: var(--hover);
  }

  .title-input:focus {
    background: var(--surface-sunken);
    border-color: var(--focus);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .save-row {
    display: flex;
    justify-content: flex-end;
    min-height: var(--control-height);
  }

  .save-bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-4);
    border-radius: var(--radius);
    background: var(--warning-soft);
  }

  .unsaved {
    margin-right: auto;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-small);
    font-weight: 560;
    color: var(--warning);
  }

  .unsaved::before {
    content: "";
    width: 0.45rem;
    height: 0.45rem;
    border-radius: 50%;
    background: currentColor;
    animation: breathe 1.6s var(--ease-in-out) infinite alternate;
  }

  @keyframes breathe {
    to {
      opacity: 0.35;
    }
  }

  .saved-note {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .block {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    gap: var(--space-3);
  }

  .block-head {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .block-head h3 {
    font-size: var(--text-ui);
    font-weight: 560;
  }

  .count-pill {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--text-muted);
    padding: 0.125rem 0.5rem;
    border-radius: var(--radius-full);
    background: var(--selected);
  }

  .mini-progress {
    flex: 1;
    max-width: 10rem;
    height: 0.3rem;
    margin-left: auto;
    border-radius: var(--radius-full);
    background: var(--surface-sunken);
    overflow: hidden;
  }

  .mini-progress span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--cat-completed);
    transition: width var(--duration-slow) var(--ease-spring);
  }

  .subtasks {
    overflow: hidden;
  }

  .subtask-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .subtask-row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 2.75rem;
    padding: 0 var(--space-3);
    border-bottom: var(--border-width) solid var(--line);
  }

  .check {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 2.75rem;
    cursor: pointer;
  }

  /* A round, animated check that matches the product, not the browser. */
  .round-check {
    appearance: none;
    -webkit-appearance: none;
    display: grid;
    place-items: center;
    width: 1.125rem;
    height: 1.125rem;
    margin: 0;
    border-radius: 50%;
    border: 1.5px solid var(--border);
    background: transparent;
    cursor: pointer;
    transition:
      background-color 200ms var(--ease-out),
      border-color 200ms var(--ease-out),
      transform 160ms var(--ease-out);
  }

  .round-check::after {
    content: "";
    width: 0.3rem;
    height: 0.55rem;
    margin-top: -2px;
    border: solid var(--button-text);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg) scale(0);
    transition: transform 260ms var(--ease-bounce);
  }

  .round-check:checked {
    background: var(--cat-completed);
    border-color: var(--cat-completed);
  }

  .round-check:checked::after {
    transform: rotate(45deg) scale(1);
  }

  .round-check:active {
    transform: scale(0.88);
  }

  .subtask-title {
    flex: 1;
    min-width: 0;
    color: var(--text);
    transition: color var(--transition-fast);
  }

  .subtask-row.completed .subtask-title {
    color: var(--text-muted);
    text-decoration: line-through;
    text-decoration-color: var(--line-strong);
  }

  .add-row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-1) 0 var(--space-3);
  }

  .add-row :global(.add-icon) {
    color: var(--text-muted);
  }

  .add-row input {
    flex: 1;
    min-width: 0;
    border-color: transparent;
    background: transparent;
    padding-left: var(--space-1);
  }

  .add-row input:focus {
    box-shadow: none;
    border-color: transparent;
    background: transparent;
  }

  .empty-note,
  .meta-empty {
    font-size: var(--text-small);
    color: var(--text-muted);
  }

  .dependencies {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3);
  }

  .dep-group {
    display: grid;
    gap: var(--space-1);
  }

  .dep-heading {
    margin: 0;
    font-size: var(--text-xs);
    font-weight: 620;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .dep-list,
  .dep-results {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-1);
  }

  .dep-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2);
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
  }

  .dep-key {
    flex-shrink: 0;
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    font-weight: 560;
    color: var(--text-secondary);
  }

  .dep-title {
    flex: 1 1 10rem;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: var(--text-small);
    color: var(--text);
  }

  .dep-project {
    flex-shrink: 0;
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .dep-status {
    flex-shrink: 0;
  }

  .dep-add {
    display: grid;
    gap: var(--space-2);
    padding-top: var(--space-3);
    border-top: var(--border-width) solid var(--line);
  }

  .dep-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-2);
  }

  .dep-field {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }

  .dep-field label {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .dep-field-direction {
    flex: 0 1 12rem;
  }

  .dep-field-search {
    flex: 1 1 14rem;
  }

  .dep-result {
    display: flex;
    width: 100%;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--control-height);
    padding: var(--space-2);
    border: var(--border-width) solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface-sunken);
    color: var(--text);
    font: inherit;
    font-size: var(--text-small);
    text-align: left;
    box-shadow: none;
  }

  .dep-result:hover:not(:disabled) {
    background: var(--selected);
  }

  .dep-result:disabled {
    opacity: 0.6;
  }

  .dep-result .dep-title {
    flex: 1;
    text-align: left;
  }

  .subtasks .empty-note {
    padding: var(--space-4) var(--space-4) var(--space-2);
  }

  .comments {
    display: grid;
    gap: var(--space-4);
  }

  .comment {
    display: flex;
    gap: var(--space-3);
  }

  .comment-main {
    flex: 1;
    min-width: 0;
  }

  .comment-header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
    min-height: 2rem;
  }

  .author-name {
    font-weight: 600;
    font-size: var(--text-small);
    color: var(--text);
  }

  .author-handle,
  .comment-time {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .comment-delete {
    margin-left: auto;
    width: 2rem;
    min-height: 2rem;
    color: var(--text-muted);
    opacity: 0;
    transition: opacity var(--transition-fast);
  }

  .comment:hover .comment-delete,
  .comment-delete:focus-visible {
    opacity: 1;
  }

  @media (hover: none) {
    .comment-delete {
      opacity: 1;
    }
  }

  .comment-delete:hover:not(:disabled) {
    color: var(--danger);
    background: var(--danger-soft);
  }

  .comment-body {
    margin-top: var(--space-1);
    padding: var(--space-3) var(--space-4);
    border-radius: 0.25rem var(--radius) var(--radius) var(--radius);
    color: var(--text);
    white-space: pre-wrap;
  }

  .composer {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-2);
    transition: box-shadow var(--transition-fast);
  }

  .composer:focus-within {
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .composer textarea {
    min-height: 3.5rem;
    border: 0;
    background: transparent;
    resize: none;
    field-sizing: content;
    max-height: 14rem;
  }

  .composer textarea:focus {
    box-shadow: none;
    background: transparent;
  }

  .composer-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: 0 0 0 var(--space-2);
  }

  .composer-hint {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  /* ── Properties ──────────────────────────────────────────────── */
  .drawer-sidebar {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    align-content: start;
    gap: var(--space-6);
    padding: var(--space-5) var(--space-5) var(--space-8);
    border-left: var(--border-width) solid var(--line);
    background: light-dark(
      oklch(0.975 calc(var(--tint) * 0.8) var(--brand-hue) / 0.6),
      oklch(0.1 0.01 var(--brand-hue) / 0.35)
    );
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .side-title {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--text-muted);
    letter-spacing: 0;
  }

  .props,
  .meta {
    margin: 0;
    display: grid;
    gap: var(--space-1);
  }

  .props {
    margin-top: calc(var(--space-4) * -1);
  }

  .prop {
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    min-height: 2.5rem;
  }

  .prop-stack {
    align-items: start;
    padding-top: var(--space-1);
  }

  .prop-stack dt {
    padding-top: 0.4rem;
  }

  .prop dt,
  .meta dt {
    font-size: var(--text-small);
    color: var(--text-muted);
  }

  .prop dt label {
    cursor: pointer;
  }

  .prop dd,
  .meta dd {
    margin: 0;
    min-width: 0;
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
  }

  .chips .meta-empty {
    padding: 0 var(--space-1);
  }

  .person-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 2rem;
    padding: 0 0.25rem;
    border-radius: var(--radius-full);
    background:
      var(--inset-fill) padding-box,
      var(--inset-edge) border-box;
    border: var(--border-width) solid transparent;
    font-size: var(--text-small);
    color: var(--text);
  }

  .person-name {
    padding-right: 0.125rem;
  }

  .label-chip {
    min-height: 2rem;
    padding-right: 0.25rem;
  }

  .chip-remove {
    min-height: 1.5rem;
    width: 1.5rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    box-shadow: none;
    color: var(--text-muted);
  }

  .chip-remove:hover:not(:disabled) {
    background: var(--danger-soft);
    color: var(--danger);
  }

  .meta {
    padding-top: var(--space-4);
    border-top: var(--border-width) solid var(--line);
  }

  .meta div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .meta dd {
    font-size: var(--text-small);
    color: var(--text-secondary);
  }

  .activity {
    display: grid;
    gap: var(--space-3);
    padding-top: var(--space-4);
    border-top: var(--border-width) solid var(--line);
  }

  .timeline {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
  }

  .timeline-item {
    position: relative;
    display: flex;
    gap: var(--space-3);
    padding-bottom: var(--space-4);
  }

  .timeline-item::before {
    content: "";
    position: absolute;
    left: 4px;
    top: 14px;
    bottom: 0;
    width: 1px;
    background: var(--line-strong);
  }

  .timeline-item:last-child::before {
    display: none;
  }

  .timeline-marker {
    position: relative;
    width: 9px;
    height: 9px;
    margin-top: 5px;
    border-radius: 50%;
    background: var(--surface-raised);
    border: 2px solid var(--accent);
    flex-shrink: 0;
  }

  .timeline-content {
    display: grid;
    gap: 0.125rem;
    min-width: 0;
  }

  .timeline-action {
    font-size: var(--text-small);
    color: var(--text-secondary);
    line-height: 1.45;
  }

  .timeline-date {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .time-tracking-block {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .time-log-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .time-log-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    font-size: var(--text-small);
  }

  .time-log-meta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 9rem;
  }

  .time-log-user {
    font-weight: 500;
    color: var(--text);
  }

  .time-log-date {
    font-size: var(--text-xs);
    color: var(--text-muted);
  }

  .time-log-desc {
    flex: 1;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .time-log-right {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .time-log-hours {
    font-weight: 600;
    color: var(--text);
  }

  .add-time-form {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-top: var(--space-2);
    border-top: var(--border-width) solid var(--line);
  }

  .time-inputs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
  }

  .time-field-hours input {
    width: 7.5rem;
  }

  .time-field-desc {
    flex: 1;
    min-width: 10rem;
  }

  @media (max-width: 52rem) {
    .drawer-panel {
      width: 100%;
      border-radius: 0;
      border-left: 0;
    }

    .drawer-body {
      display: block;
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .drawer-main {
      overflow: visible;
      padding: var(--space-5) var(--space-4) var(--space-6);
    }

    .drawer-sidebar {
      overflow: visible;
      border-left: 0;
      border-top: var(--border-width) solid var(--line);
      padding: var(--space-5) var(--space-4);
      padding-bottom: max(var(--space-8), env(safe-area-inset-bottom));
    }

    .drawer-header {
      padding-left: var(--space-3);
      flex-wrap: wrap;
    }

    .header-actions {
      margin-inline-start: auto;
      flex-wrap: wrap;
      max-width: 100%;
    }

    .step-count,
    .project-title,
    .crumbs :global(.crumb-sep),
    .composer-hint {
      display: none;
    }

    .title-input {
      width: 100%;
      margin: 0;
      font-size: 1.3125rem;
    }

    .time-field-desc {
      min-width: min(10rem, 100%);
    }

    .time-log-meta {
      min-width: 0;
      flex-wrap: wrap;
    }

    .time-log-row,
    .block-head,
    .save-bar,
    .add-row {
      flex-wrap: wrap;
    }
  }
</style>
