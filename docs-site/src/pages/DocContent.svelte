<script lang="ts">
  import CodeBlock from "../components/CodeBlock.svelte";
  import Callout from "../components/Callout.svelte";
  import packageInfo from "../../package.json";

  const source = "https://github.com/maruf-pfc/trestle";
  const upstream = "https://github.com/blackstart-labs/trestle";
  const version = "v" + packageInfo.version;

  interface Props {
    sectionId: string;
    theme: "light" | "dark";
  }

  let { sectionId, theme }: Props = $props();
</script>

<div class="prose">
  {#if sectionId === "getting-started"}
    <h1>Welcome & Core Concepts</h1>
    <p class="lead">Trestle is a self-hosted workspace for projects, tasks, workflows, and team collaboration — built to give you complete data ownership without SaaS complexity.</p>

    <Callout type="tip" title="THE TRESTLE PRINCIPLE">
      A single task identity (e.g. <code>TR-42</code>) connects your lists, boards, planning, and documentation. Trestle displays real state only — no artificial metrics, fake team counts, or SaaS telemetry.
    </Callout>

    <h2>The Core Hierarchy</h2>
    <p>Trestle organizes work through four clear tiers:</p>
    <ul>
      <li><strong>Instance:</strong> Your running Trestle server, operated independently on your own infrastructure.</li>
      <li><strong>Workspaces:</strong> Multi-tenant containers. Workspaces partition all projects, tasks, members, and custom workflows.</li>
      <li><strong>Projects:</strong> Focused initiatives within a workspace with their own prefix keys (e.g. <code>API</code>, <code>APP</code>, <code>DOCS</code>).</li>
      <li><strong>Tasks:</strong> The canonical work item. Every bug, feature, or story is a task with an atomic identifier (<code>&lt;KEY&gt;-&lt;NUM&gt;</code>).</li>
    </ul>

    <h2>Interface Overview</h2>
    <div class="screenshot-container">
      <picture>
        <source media="(max-width: 640px)" srcset={"/assets/product/dashboard-" + theme + "-mobile.webp"} />
        <img src={"/assets/product/dashboard-" + theme + ".webp"} alt="Trestle dashboard with an example workspace" class="app-screenshot-preview" loading="lazy" />
      </picture>
    </div>
    <p>The application interface consists of three primary zones:</p>
    <ul>
      <li><strong>Navigation Sidebar:</strong> Quick workspace switcher, project links, global search, and workspace settings.</li>
      <li><strong>Main Canvas:</strong> Your primary working area — switch between the <em>Project Dashboard</em>, dense <em>List View</em>, and visual <em>Kanban Board</em>.</li>
      <li><strong>Task Detail Drawer:</strong> A non-disruptive slide-out panel allowing you to inspect subtasks, assignees, labels, and activity without losing your scroll position.</li>
    </ul>

  {:else if sectionId === "quickstart-guide"}
    <h1>First Steps & Sign-In</h1>
    <p class="lead">Getting started with your Trestle instance: logging in, creating your first workspace, and setting up initial projects.</p>

    <h2>1. Signing In</h2>
    <p>Open your browser and navigate to your Trestle instance URL (typically <code>http://localhost:3000</code> in local development or your domain in production).</p>
    <p>Sign in with the credentials set during production bootstrap or shown by the local development runner.</p>

    <Callout type="note" title="SECURITY RECOMMENDATION">
      Use a unique password chosen during bootstrap. To reset an account password, ask the instance operator to run <code>trestle resetpassword</code> with the instance configuration. In native mode run <code>./run-native.sh operator resetpassword</code>.
    </Callout>

    <h2>2. Choosing or Creating a Workspace</h2>
    <p>After authentication, Trestle presents the <strong>Workspace Chooser</strong>:</p>
    <ol>
      <li>Select an existing workspace from your list to enter immediately.</li>
      <li>Click <strong>+ New Workspace</strong> to create an isolated workspace for a new company, client, or initiative.</li>
      <li>Give your workspace a friendly name (e.g. <code>Acme Studio</code>) and save.</li>
    </ol>

    <h2>3. Creating Your First Project</h2>
    <p>Inside your workspace, click <strong>+ New Project</strong> from the sidebar:</p>
    <ul>
      <li><strong>Project Name:</strong> A descriptive title (e.g. <code>Web Application</code>).</li>
      <li><strong>Prefix Key:</strong> A short 2 to 5 character code (e.g. <code>WEB</code>). All tasks in this project will receive atomic identifiers like <code>WEB-1</code>, <code>WEB-2</code>.</li>
      <li><strong>Description:</strong> Brief overview of the project scope.</li>
    </ul>

  {:else if sectionId === "workspaces"}
    <h1>Workspace Management</h1>
    <p class="lead">Workspaces provide clean, isolated boundaries for teams, departments, or separate client engagements.</p>

    <h2>Workspace Isolation</h2>
    <p>Everything in Trestle belongs to a workspace:</p>
    <ul>
      <li>Projects, tasks, subtasks, and comments are fully partitioned.</li>
      <li>Custom workflow statuses and category mappings are configured per Project within the Workspace.</li>
      <li>Team memberships and roles are scoped exclusively to each workspace.</li>
    </ul>

    <h2>Switching Between Workspaces</h2>
    <p>You can belong to multiple workspaces with a single user account:</p>
    <ol>
      <li>Click the workspace name at the top of the left sidebar.</li>
      <li>Select any workspace from the dropdown list to switch instantly without re-authenticating.</li>
      <li>Use the global shortcut <code>⌘K</code> (or <code>Ctrl+K</code>) and type <em>Switch Workspace</em>.</li>
    </ol>

    <h2>Workspace Settings</h2>
    <p>Workspace Owners and Admins can access workspace configuration by clicking <strong>Settings</strong> in the sidebar:</p>
    <ul>
      <li><strong>General:</strong> Update workspace display name and identity hue.</li>
      <li><strong>Members:</strong> Add existing user accounts, change roles, and revoke access from the Members view.</li>
      <li><strong>Workflow:</strong> Manage statuses from the Project toolbar.</li>
    </ul>

  {:else if sectionId === "members-roles"}
    <h1>Members, Roles & Access</h1>
    <p class="lead">Trestle uses role-based access control (RBAC) to ensure team members have the appropriate level of authority.</p>

    <h2>Permission Roles</h2>
    <table class="manual-table">
      <thead>
        <tr>
          <th>Role</th>
          <th>Capabilities</th>
          <th>Best For</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Owner</strong></td>
          <td>Manage Workspace settings and members, and transfer ownership.</td>
          <td>Workspace creators, founders, lead operators.</td>
        </tr>
        <tr>
          <td><strong>Admin</strong></td>
          <td>Create/edit Projects, manage workflow statuses, add existing users, and update settings.</td>
          <td>Project managers, team leads.</td>
        </tr>
        <tr>
          <td><strong>Member</strong></td>
          <td>Create, edit, assign, and complete tasks; log time, post comments, and manage subtasks.</td>
          <td>Active contributors, engineers, designers.</td>
        </tr>
        <tr>
          <td><strong>Guest</strong></td>
          <td>View accessible content and post comments, but cannot edit tasks.</td>
          <td>Clients, external contractors, stakeholders.</td>
        </tr>
      </tbody>
    </table>

    <h2>Access scope</h2>
    <p>Role determines what a person can do; access determines where they can do it.</p>
    <ul>
      <li><strong>Whole workspace:</strong> Access to all current and future projects and workspace features permitted by their role.</li>
      <li><strong>Specific projects:</strong> Select one or more projects for a Member or Guest. They see only those projects, their tasks, eligible assignees, and matching search results. Workspace-wide member lists, planning, reports, documents, boards and settings are unavailable. Newly created projects are not shared automatically.</li>
    </ul>
    <p>Owners and Admins always have whole-workspace access. Change a member's scope using the access control in their People row. Remove a project from the checklist to revoke access, or clear all projects to suspend their project access without removing their membership. Existing task assignments and logged time are retained; any active timer in a revoked project is discarded. Existing members retain their original whole-workspace access after upgrading.</p>

    <h2>Adding Team Members</h2>
    <ol>
      <li>Ask the instance operator to provision the user with <code>trestle adduser</code> if they do not have an account.</li>
      <li>Open <strong>Members</strong> in the Workspace navigation as an Owner or Admin.</li>
      <li>In <strong>Add a member</strong>, enter the existing username and select a role.</li>
      <li>Choose <strong>Whole workspace</strong> or <strong>Specific projects</strong>. For specific access, check the projects to share.</li>
      <li>Click <strong>Add to workspace</strong>. The user can then access the selected scope.</li>
    </ol>
    <p>Invitation links and email invitations are not implemented. Use specific-project access when sharing work with external collaborators.</p>

    <h2>Ownership Transfer</h2>
    <p>A workspace has exactly one Owner. To transfer ownership:</p>
    <ul>
      <li>Open <strong>Members</strong> as the current Owner.</li>
      <li>Choose <strong>Transfer ownership</strong> and select a member with whole-workspace access.</li>
      <li>Confirm your password. Ownership is transferred atomically and your role becomes Admin.</li>
    </ul>

  {:else if sectionId === "projects"}
    <h1>Projects & Prefix Keys</h1>
    <p class="lead">Projects organize tasks toward specific deliverables with dedicated human-readable prefix keys.</p>

    <h2>The Power of Prefix Keys</h2>
    <p>Every project in Trestle defines a unique prefix key (e.g. <code>API</code>, <code>UI</code>, <code>OPS</code>). This prefix establishes the human-readable identifier for all tasks:</p>
    <div class="key-example-badge">
      <span class="prefix">API</span><span class="divider">-</span><span class="num">104</span>
    </div>
    <p>Why human keys matter:</p>
    <ul>
      <li><strong>Clarity:</strong> Mentioning <code>API-104</code> in chat or commit messages immediately conveys context.</li>
      <li><strong>Atomic Counting:</strong> Task numbers increment sequentially per project without collision.</li>
      <li><strong>Fast Search:</strong> Typing any key into the Command Palette (<code>⌘K</code>) opens the task instantly.</li>
    </ul>

    <h2>Archiving Projects</h2>
    <p>When an initiative wraps up, archive the project rather than deleting it. Archiving preserves task history, comments, and audit trails. Owners and Admins can find it in the Archived Projects list and restore it.</p>

  {:else if sectionId === "project-dashboard"}
    <h1>Dashboard & Progress Rails</h1>
    <p class="lead">The Workspace dashboard shows assigned work, projects and deadlines. Each Project has a progress rail computed from its tasks.</p>

    <h2>The Continuous Progress Rail</h2>
    <div class="screenshot-container">
      <picture>
        <source media="(max-width: 640px)" srcset={"/assets/product/board-" + theme + "-mobile.webp"} />
        <img src={"/assets/product/board-" + theme + ".webp"} alt="Trestle project board with its progress rail and workflow columns" class="app-screenshot-preview" loading="lazy" />
      </picture>
    </div>
    <p>The Progress Rail spans every status category in a single visual bar at the top of the project. It provides an immediate visual breakdown of where work stands:</p>
    <ul>
      <li><strong>Backlog:</strong> Ideas and deferred tasks.</li>
      <li><strong>Unstarted:</strong> Ready for execution.</li>
      <li><strong>Started:</strong> Actively being worked on.</li>
      <li><strong>Completed:</strong> Delivered and verified.</li>
      <li><strong>Cancelled:</strong> Intentionally stopped work.</li>
    </ul>
    <p>Clicking any segment on the rail instantly filters the task list to that category.</p>

    <h2>Honest Completion Math</h2>
    <Callout type="note" title="NO ARTIFICIAL METRICS">
      Trestle calculates completion strictly from real task counts:
      <br /><br />
      <code>Completion Rate = Completed ÷ (Total Tasks − Cancelled)</code>
      <br /><br />
      Cancelled tasks are excluded from the denominator so dropped work never artificially inflates your progress!
    </Callout>

    <h2>The 7-Day Deadline Timeline</h2>
    <p>The dashboard displays a rolling 7-day calendar bar highlighting upcoming commitments. Overdue tasks are prominently flagged with an alert dot to prevent deadline slips.</p>

  {:else if sectionId === "tasks-overview"}
    <h1>Tasks & Human Keys</h1>
    <p class="lead">The task is Trestle's canonical work item — flexible enough for bugs, user stories, chores, and high-level milestones.</p>

    <h2>Anatomy of a Task</h2>
    <ul>
      <li><strong>Identifier:</strong> The immutable human key (e.g. <code>TR-45</code>).</li>
      <li><strong>Title:</strong> Clear, action-oriented task summary.</li>
      <li><strong>Description:</strong> Rich markdown content supporting lists, links, quotes, and code blocks.</li>
      <li><strong>Status:</strong> Current position in your workflow (e.g. <em>In Progress</em>, <em>Testing</em>).</li>
      <li><strong>Priority:</strong> Four distinct levels — <code>Urgent</code>, <code>High</code>, <code>Medium</code>, and <code>Low</code>.</li>
      <li><strong>Due Date:</strong> Target delivery date with relative recency indicators (e.g. <em>Due in 2 days</em>, <em>Overdue by 1 day</em>).</li>
      <li><strong>Estimate:</strong> Estimated duration or points (e.g. <code>2h</code>, <code>4h</code>, <code>1d</code>).</li>
      <li><strong>Assignees:</strong> One or more team members responsible for execution.</li>
      <li><strong>Labels:</strong> Reusable color-coded tags for categorization (e.g. <code>Frontend</code>, <code>Bug</code>, <code>Security</code>).</li>
    </ul>

    <h2>Quick Task Creation</h2>
    <p>Create tasks with zero friction:</p>
    <ul>
      <li>Click <strong>+ New Task</strong> in the project toolbar.</li>
      <li>Or use the keyboard shortcut <code>C</code> anywhere inside a project view.</li>
      <li>Press <code>Enter</code> to save and create another task immediately.</li>
    </ul>

  {:else if sectionId === "list-and-board"}
    <h1>List & Kanban Views</h1>
    <p class="lead">Switch effortlessly between high-density tabular lists and visual Kanban boards depending on how you prefer to work.</p>

    <h2>List View</h2>
    <div class="screenshot-container">
      <picture>
        <source media="(max-width: 640px)" srcset={"/assets/product/list-" + theme + "-mobile.webp"} />
        <img src={"/assets/product/list-" + theme + ".webp"} alt="Example task list with status, priorities, due dates and assignees" class="app-screenshot-preview" loading="lazy" />
      </picture>
    </div>
    <p>The List View is designed for daily scanning and task organization:</p>
    <ul>
      <li><strong>Inline Property Changes:</strong> Click any status chip, priority badge, or due date directly on the row to change it immediately — no modal required.</li>
      <li><strong>Keyboard access:</strong> Use Tab to reach task and property controls, and Enter or Space to activate them.</li>
      <li><strong>Filtering:</strong> Narrow the list using the status and assignee controls.</li>
    </ul>

    <h2>Kanban Board View</h2>
    <p>The Board View visualizes your workflow columns grouped across categories:</p>
    <ul>
      <li><strong>Drag and Drop:</strong> Drag task cards smoothly between columns to update status.</li>
      <li><strong>Keyboard and touch:</strong> Use the status control on a card to move a task without dragging.</li>
      <li><strong>Quick Add Slots:</strong> Use the add control in the column header to create tasks directly in that workflow stage.</li>
      <li><strong>Large Project Sync:</strong> When a project has more than 100 tasks, Board view loads up to 100 tasks per status column in parallel so every column stays in sync with the top progress rail and column counts.</li>
    </ul>

  {:else if sectionId === "planning"}
    <h1>Planning, OKRs &amp; Cycles</h1>
    <p class="lead">Structure high-level company Goals, Objectives, measurable Key Results, time-boxed Cycles, and feature Modules linked directly to canonical tasks.</p>

    <h2>Hierarchy &amp; Types</h2>
    <ul>
      <li><strong>Goals &amp; Objectives:</strong> Top-level strategic initiatives and nested objectives with owner assignment, target dates, and status tracking (<code>planned</code>, <code>active</code>, <code>at_risk</code>, <code>blocked</code>, <code>completed</code>, <code>cancelled</code>).</li>
      <li><strong>Key Results:</strong> Quantitative metrics attached to Objectives with configurable <code>target</code> and <code>actual</code> values that automatically roll up average progress to parent Objectives and Goals.</li>
      <li><strong>Cycles &amp; Modules:</strong> Project-scoped sprint iterations and functional modules. Each task can belong to at most one Cycle and one Module at a time.</li>
    </ul>

    <h2>Linking Canonical Tasks</h2>
    <p>Planning items never duplicate tasks. Search and link existing project tasks directly from the Planning inspector to see live <strong>total</strong>, <strong>completed</strong>, and <strong>cancelled</strong> task rollups.</p>

  {:else if sectionId === "custom-statuses"}
    <h1>Workflow Statuses</h1>
    <p class="lead">Configure custom workflow pipelines tailored to your team's development lifecycle while retaining stable semantic categories.</p>

    <h2>The 5 Canonical Categories</h2>
    <p>Every custom status is mapped to one of five stable categories so dashboard math and filters always remain accurate:</p>
    <ul>
      <li><strong>Backlog:</strong> Ideas, triage items, or deferred work.</li>
      <li><strong>Unstarted:</strong> To Do, Planned, Ready for Sprint.</li>
      <li><strong>Started:</strong> In Progress, In Review, QA / Testing.</li>
      <li><strong>Completed:</strong> Done, Shipped, Released.</li>
      <li><strong>Cancelled:</strong> Won't Fix, Duplicate, Abandoned.</li>
    </ul>

    <h2>Configuring Statuses</h2>
    <ol>
      <li>In any project, click <strong>Workflow Settings</strong> (or the gear icon on the board).</li>
      <li>Click <strong>+ Add Status</strong>.</li>
      <li>Choose a display name (e.g. <code>Code Review</code>), select a category (e.g. <code>Started</code>), and pick a color tint.</li>
      <li>Drag statuses to reorder column order on your Kanban board.</li>
    </ol>

    <h2>Safe Delete Remap Safeguard</h2>
    <p>Trestle prevents orphaned tasks. When you delete a status that currently contains tasks, Trestle prompts you to select a replacement status:</p>
    <Callout type="tip" title="DATA SAFETY">
      All affected tasks are atomically reassigned to your chosen replacement status before the old status is removed. No task is ever lost or left in an invalid state.
    </Callout>

  {:else if sectionId === "task-details"}
    <h1>Task Drawer & Subtasks</h1>
    <p class="lead">The Task Detail Drawer lets you inspect and edit complex task metadata without losing your place on the board or list.</p>

    <h2>The Slide-Out Drawer</h2>
    <p>Clicking any task opens the side drawer from the right edge:</p>
    <ul>
      <li><strong>Editing:</strong> Status, priority and due dates save on change. Title and description are saved explicitly, and unsaved text is retained until saved or discarded.</li>
      <li><strong>Context Preservation:</strong> The underlying list or board remains visible and responsive behind the drawer.</li>
      <li><strong>Quick Close:</strong> Press <code>Esc</code> or click outside to dismiss the drawer.</li>
    </ul>

    <h2>Checklist Subtasks</h2>
    <p>Break complex work into actionable, checklist items:</p>
    <ul>
      <li>Click <strong>+ Add Subtask</strong> inside the drawer.</li>
      <li>Enter subtask items and press <code>Enter</code> to rapidly create a checklist.</li>
      <li>Checking off subtasks updates the progress indicator in real-time (e.g. <code>3/5 completed</code>).</li>
    </ul>

    <h2>Multi-Assignees & Labels</h2>
    <p>Assign tasks to multiple contributors. Each person receives an avatar with an identity hue generated deterministically from their user ID. Add color-coded labels to classify work across functional areas (e.g. <code>Backend</code>, <code>Security</code>, <code>v1.0</code>).</p>

  {:else if sectionId === "collaboration"}
    <h1>Comments & Activity Stream</h1>
    <p class="lead">Communicate with teammates directly inside tasks and maintain an immutable audit trail of all project changes.</p>

    <h2>Task Discussions</h2>
    <p>Post updates and collaborate in context:</p>
    <ul>
      <li>Write comments using standard GitHub-flavored Markdown.</li>
      <li>Embed code snippets with syntax blocks, bullet lists, and links.</li>
      <li>Comments are timestamped and attributed with author avatar badges.</li>
    </ul>

    <h2>The Audit Activity Stream</h2>
    <p>Every task maintains an automatic audit timeline documenting all changes over time:</p>
    <ul>
      <li>Status transitions (e.g. <em>In Progress → Code Review</em>).</li>
      <li>Assignee additions and removals.</li>
      <li>Priority escalations and due date revisions.</li>
      <li>Subtask creations and completions.</li>
    </ul>

  {:else if sectionId === "time-tracking"}
    <h1>Live Time Tracking & Timesheets</h1>
    <p class="lead">Accurately record and monitor time spent on individual tasks with persistent live timers and flexible manual logging.</p>

    <h2>Live Tracking Engine</h2>
    <p>Track work in real-time as you do it:</p>
    <ul>
      <li><strong>1-Click Start:</strong> Start tracking from the Task Detail Drawer, Kanban Board cards, or List view rows.</li>
      <li><strong>Pause &amp; Resume:</strong> Pause your active timer during breaks without creating duplicate entries or losing elapsed time, then resume right where you left off.</li>
      <li><strong>Global Header Indicator:</strong> An active live indicator in the top header displays your live ticking timer (<code>HH:MM:SS</code>), task key, and 1-click pause/resume, stop, or discard controls across the whole app.</li>
      <li><strong>Server-Authoritative State:</strong> One active timer per user is enforced by the server and synced across browser tabs and devices.</li>
      <li><strong>Automatic Calculation:</strong> Stopping a timer subtracts paused duration, computes exact elapsed hours, and records the time log atomically.</li>
    </ul>

    <h2>Time Reports &amp; CSV Export</h2>
    <p>Open <strong>Time reports</strong> from the workspace sidebar to audit recorded hours:</p>
    <ul>
      <li>Filter by quick presets (<strong>Today</strong>, <strong>This week</strong>, <strong>This month</strong>) or custom date ranges up to 367 days, plus Project and Team Member filters (for Owners/Admins).</li>
      <li>Export filtered timesheets directly to <strong>CSV</strong> (<code>trestle-timesheet.csv</code>) with formula-injection protection.</li>
    </ul>

    <h2>Timesheet History & Manual Entry</h2>
    <p>In the Task Detail Drawer under Time Tracking:</p>
    <ul>
      <li>Log past work sessions with hours, custom dates, and work notes.</li>
      <li>Inspect the chronological list of all logged time entries on the task.</li>
      <li>Total spent hours update automatically and display on cards in both List and Kanban views.</li>
    </ul>

    <h2>Data Portability & Export</h2>
    <p>Export your records anytime without lock-in:</p>
    <ul>
      <li><strong>Workspace Export:</strong> Portable JSON snapshot of workspace data under <em>Settings → Workspace → Data export &amp; backup</em>. It is not a full database backup or a round-trip import.</li>
      <li><strong>Project Export:</strong> Individual project JSON exports available directly in the <em>Edit Project</em> modal.</li>
    </ul>

  {:else if sectionId === "command-palette"}
    <h1>Command Palette & Search</h1>
    <p class="lead">Move through your workspace at the speed of thought with global keyboard navigation and instant search.</p>

    <h2>Opening the Palette</h2>
    <p>Press <kbd>⌘K</kbd> on macOS or <kbd>Ctrl+K</kbd> on Windows/Linux from anywhere in the application. You can also click the search icon in the top header.</p>

    <h2>What You Can Search</h2>
    <ul>
      <li><strong>Tasks by Key:</strong> Type <code>TR-12</code> to jump directly to that task.</li>
      <li><strong>Tasks by Title:</strong> Search task titles across all projects in the workspace.</li>
      <li><strong>Projects:</strong> Jump to any project dashboard, list, or board.</li>
      <li><strong>Actions:</strong> Quick actions like <em>Create Task</em>, <em>Toggle Theme</em>, or <em>Switch Workspace</em>.</li>
    </ul>

    <h2>Essential Keyboard Shortcuts</h2>
    <table class="manual-table">
      <thead>
        <tr>
          <th>Shortcut</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><kbd>⌘K</kbd> / <kbd>Ctrl+K</kbd></td>
          <td>Open Command Palette & Global Search</td>
        </tr>
        <tr>
          <td><kbd>C</kbd></td>
          <td>Create a new task in active project</td>
        </tr>
        <tr>
          <td><kbd>Esc</kbd></td>
          <td>Close top drawer, modal, or dropdown</td>
        </tr>
        <tr>
          <td><kbd>↑</kbd> / <kbd>↓</kbd></td>
          <td>Navigate through task list rows</td>
        </tr>
        <tr>
          <td><kbd>Enter</kbd></td>
          <td>Open focused task in detail drawer</td>
        </tr>
        <tr>
          <td><kbd>Alt + ←</kbd> / <kbd>Alt + →</kbd></td>
          <td>Move focused card between Kanban columns</td>
        </tr>
      </tbody>
    </table>

  {:else if sectionId === "personalization"}
    <h1>Themes & Appearance</h1>
    <p class="lead">Tailor Trestle to your personal work style with dark and light themes, custom brand accents, and accessible contrast.</p>

    <h2>Themes</h2>
    <p>Trestle ships with two carefully calibrated visual modes:</p>
    <ul>
      <li><strong>Night-Shift Dark:</strong> A deep, near-black workbench designed for evening productivity and low eye fatigue. Resting panels carry subtle luminous edges rather than harsh drop shadows.</li>
      <li><strong>Studio Light:</strong> A warm, cool off-white aesthetic mirroring the same surface structure with crisp clarity.</li>
    </ul>
    <p>Toggle themes instantly using the sun/moon icon in the header or via the Command Palette (<kbd>⌘K</kbd> → <em>Toggle Theme</em>).</p>

    <h2>Brand Accent Presets</h2>
    <p>Customize the primary action and focus hue in <strong>Settings → Appearance</strong>:</p>
    <ul>
      <li><strong>Lilac (Default):</strong> Soft, focused brand purple.</li>
      <li><strong>Cyan:</strong> Electric technical blue.</li>
      <li><strong>Emerald:</strong> Crisp balanced green.</li>
      <li><strong>Amber:</strong> Warm honey gold.</li>
      <li><strong>Rose:</strong> Vivid crimson red.</li>
    </ul>

    <Callout type="tip" title="ACCESSIBILITY FIRST">
      Every theme and accent combination satisfies WCAG 2.2 AA contrast standards (minimum 4.5:1 for body copy and 3:1 for interactive controls).
    </Callout>

  {:else if sectionId === "boards"}
    <h1>Diagrams & Whiteboards</h1>
    <p class="lead">Native visual workspaces for software architectures, system flowcharts, and freeform brainstorming — without external cloud dependencies or relaxed security policies.</p>

    <h2>Visual Gallery & Dual Views</h2>
    <p>Open <strong>Diagrams</strong> or <strong>Whiteboards</strong> from the sidebar navigation. The gallery supports two viewing modes:</p>
    <ul>
      <li><strong>Grid View (Default):</strong> High-density cards showing board previews, kind badges, and relative modification recency.</li>
      <li><strong>List View:</strong> Linear row layout with quick-action Open and Delete buttons pinned to the right side.</li>
    </ul>

    <h2>Diagram Architecture & Flowcharts</h2>
    <p>Create clean, precise system architectures, database ER diagrams, and process flowcharts:</p>
    <ul>
      <li><strong>Shape Library:</strong> Rectangles, rounded boxes, diamonds (decisions), cylinders (databases), sticky notes, and text blocks.</li>
      <li><strong>Smart Connectors:</strong> Dynamic arrows that attach to shapes and route automatically (straight, orthogonal elbow, or curved bezier paths).</li>
      <li><strong>Alignment & Layering:</strong> Distribute evenly, snap to grid, group/ungroup, and reorder z-index layers.</li>
    </ul>

    <h2>Infinite Whiteboard Sketching</h2>
    <p>Brainstorm, sketch wireframes, and collaborate on an infinite digital canvas:</p>
    <ul>
      <li><strong>Drawing Tools:</strong> Freehand vector pen, geometric primitives, sticky notes, and text labels.</li>
      <li><strong>Right-Hand Properties Palette:</strong> Always-accessible color swatches, stroke styles, fills, and font properties.</li>
      <li><strong>Infinite Navigation:</strong> Smooth pan with <kbd>Space</kbd> + drag or scroll wheel, pointer-centered zoom, and fit-to-drawing.</li>
    </ul>

    <h2>Import, Export & Portability</h2>
    <p>Maintain complete ownership of your visual artifacts with standard formats:</p>
    <ul>
      <li><strong>Export Formats:</strong> Export drawings as standalone vector <code>.svg</code>, high-resolution <code>.png</code>, or full JSON/XML source.</li>
      <li><strong>Import Support:</strong> Import compatible Trestle diagram XML or whiteboard JSON into a new unsaved board with automatic <code>4000×4000</code> canvas bounds clamping and inert plain-text label sanitization.</li>
      <li><strong>Permanent Deletion:</strong> Workspace <strong>Owners</strong> and <strong>Admins</strong> can archive or permanently delete drawings with audit logging and modal confirmations.</li>
    </ul>

  {:else if sectionId === "documents"}
    <h1>Documents & Knowledge Base</h1>
    <p class="lead">A Trilium-inspired 3-pane knowledge management environment combining nested document trees, bi-directional backlinks, and live Markdown editing.</p>

    <h2>3-Pane Architecture</h2>
    <p>Trestle’s document view is organized into three intuitive panels:</p>
    <ul>
      <li><strong>Left Pane (Tree Navigation):</strong> Deeply nested, collapsible document hierarchy with instant search and inline <code>+</code> child note creation.</li>
      <li><strong>Center Pane (Editor & Reader):</strong> Breadcrumb ancestry path, document title, word count / reading time stats, and live Markdown editor with instant preview.</li>
      <li><strong>Right Pane (Attributes & Inspector):</strong> Note metadata, tag management, parent note relationship, sub-notes directory, and incoming bi-directional backlinks.</li>
    </ul>

    <h2>Bi-Directional Backlinks & Wiki Links</h2>
    <p>Connect your thoughts and build an interconnected knowledge web:</p>
    <ul>
      <li>Click <strong>Copy link</strong> in any document to copy its canonical identifier.</li>
      <li>Paste <code>[[UUID|Title]]</code> anywhere in Markdown content to create clickable cross-references.</li>
      <li>The right-hand inspector automatically indexes incoming references under <strong>Backlinks</strong>.</li>
    </ul>

    <h2>Revisions, Graph & Recovery</h2>
    <ul>
      <li><strong>Immutable Revisions:</strong> Every save creates a restorable snapshot in the revision history modal.</li>
      <li><strong>Knowledge Graph:</strong> View an interactive SVG network visualization of your workspace’s document connections.</li>
      <li><strong>Archive and restore:</strong> Owners and Admins can recover archived documents from the Archived view.</li>
      <li><strong>Sub-Tree Safe Deletion:</strong> Workspace <strong>Owners</strong> and <strong>Admins</strong> can permanently delete documents; child notes are automatically re-parented to the deleted note’s parent so no sub-tree is orphaned.</li>
    </ul>

  {:else if sectionId === "release-notes"}
    <h1>What's new in {version}</h1>
    <p class="lead">Share only the projects your collaborators need, with a clearer task assignee picker and enforced project permissions.</p>
    <div class="guide-links">
      <a href={source + "/releases"}><strong>Release downloads</strong><span>Check published releases and assets</span></a>
      <a href="#self-hosting"><strong>Upgrade &amp; install</strong><span>Choose the right deployment path</span></a>
    </div>
    <h2>Project access</h2>
    <p>Owners and Admins can give Members and Guests access to the whole workspace or only selected projects. The project checklist can be updated later, and new projects are not automatically shared with restricted members. Server-side authorization applies to project lists, task search, assignment, dependencies, avatars, timers and workspace-wide resources. <a href="#members-roles">See the member access guide.</a></p>
    <h2>Task assignee avatars</h2>
    <p>The task composer now shows selected members' profile images, with initials as a fallback. Only members eligible for the current project appear in its assignee picker.</p>
    <h2>From v0.3.1: Windows setup</h2>
    <p>The runner now checks the WinGet exit status, discovers Docker Desktop in both per-user and machine installations, preserves portable tool paths, and reuses a ready Podman engine. When Docker cannot be installed, use an existing PostgreSQL database with <code>-ExternalDatabase</code>. See <a href="#self-hosting">Windows installation</a>.</p>
    <h2>From v0.3.0: integration security</h2>
    <p>Optional AES-256-GCM encryption protects stored provider credentials using an instance key. Existing encrypted credentials fail closed if the key is missing or incorrect. The offline command encrypts legacy credentials and supports atomic key rotation. Manual notification tests are rate-limited in PostgreSQL across app processes, and stale Telegram topic deliveries cannot overwrite newer settings.</p>
    <h2>Native self-hosting and recovery</h2>
    <p>Run a private PostgreSQL cluster without Docker on Linux or macOS. The runner handles migrations, initial setup, backups and restore to an isolated database. Android ARM64 via Termux is experimental. <a href="#native-hosting">Read the native setup guide.</a></p>
    <h2>Mobile and accessibility</h2>
    <p>Responsive navigation keeps the current section visible, while calendars, dropdowns, the knowledge graph and image upload controls fit narrow windows. Document contrast and keyboard skip-to-content behavior are improved. The existing light, dark and accent color system is unchanged.</p>
    <p>Local browser checks covered 19 populated views, phone portrait and landscape, tablet, desktop and 320px with 200% text in both themes. Physical Android, iOS/Safari and macOS testing remains pending. Windows runner behavior is covered by automated regression tests; real Docker Desktop installation depends on the host.</p>
    <h2>Before upgrading</h2>
    <ol>
      <li>Make and verify a full PostgreSQL backup and keep the exact prior release or image digest.</li>
      <li>Apply the new forward migration before serving traffic. Existing members retain whole-workspace access; use Members to grant specific project access when appropriate.</li>
      <li>Revoking project access preserves historical assignments and logged time but discards active unlogged timers for inaccessible projects. Legacy dependency activity without project identifiers is hidden from restricted users.</li>
      <li>For existing integrations, <a href="#integrations">configure and protect credentials</a> using the offline command; encryption is not retroactive.</li>
      <li>Verify sign-in, data and provider test messages. Retain matching encryption keys securely for each backup.</li>
    </ol>
    <Callout type="note">Workspace JSON and project exports remain portable snapshots, not full instance backups. General workspace JSON/CSV import and in-app full database restoration are not implemented.</Callout>

  {:else if sectionId === "integrations"}
    <h1>Chat Integrations &amp; Security</h1>
    <p class="lead">Send project task notifications to Telegram, Slack or Discord, and keep provider credentials private.</p>
    <h2>Connect a project</h2>
    <ol>
      <li>Sign in as a Workspace owner or admin; open <strong>Settings → Integration</strong>.</li>
      <li>Choose the Workspace and Project, then select the provider's connection action.</li>
      <li>Enter a bot token and Chat ID for Telegram (including the minus sign for groups), or an incoming webhook URL for Slack or Discord. For Telegram forums, you can enter the optional Topic ID; the bot must have permission to post there.</li>
      <li>Save the connection and send a test message. Check the delivery status on the provider card. Do not share credentials in screenshots or logs.</li>
    </ol>
    <p>Connections are scoped to a project. An existing credential is never returned to the browser; leave the credential field empty if you only need to change other saved settings. Use the provider's disconnect action to remove the saved connection.</p>
    <Callout type="note" title="Test cooldown">Manual test requests are limited across application processes. If a test is rejected with HTTP 429, wait for the requested retry interval. A failed delivery is not proof that a credential has been saved incorrectly; check the provider permissions and configuration too.</Callout>
    <h2>Protect saved credentials</h2>
    <p>The native runner creates an encryption key automatically. Existing container and source installations must explicitly set <code>TRESTLE_INTEGRATION_KEY</code> (standard base64 for 32 random bytes). Without it, new credentials remain unencrypted for backwards compatibility. Already encrypted rows cannot be used without the matching key.</p>
    <p>Generate a key locally on the operator's machine and save it to protected configuration; never paste it into an issue, commit, or backup dump.</p>
    <CodeBlock lang="bash" code={`umask 077
openssl rand -base64 32 > integration-key.txt
chmod 600 integration-key.txt`} />
    <p>Stop all app processes while leaving PostgreSQL running. Take a verified backup, set the key securely in the application and offline command environment, run the migrations and protect existing rows before restarting.</p>
    <CodeBlock lang="bash" code={`# From a configured source/binary deployment
./trestle migrate
./trestle protectintegrations

# From the production Compose installation directory
docker compose -p trestle-production stop app
docker compose -p trestle-production run --rm migrate
docker compose -p trestle-production run --rm migrate protectintegrations
docker compose -p trestle-production up -d --wait app`} />
    <p>For rootless Podman and key rotation, follow the <a href={source + "/blob/main/docs/operations.md#protect-integration-credentials"}>detailed operator guide</a>. Rotate by providing the old key through <code>TRESTLE_INTEGRATION_PREVIOUS_KEY</code> only to the offline command; keep copies for older backups.</p>
    <Callout type="warning" title="Before restarting">If encryption or rotation reports an error, keep the app stopped and reconcile the configured keys. Do not discard an old key while a backup still needs it. Old dumps and WAL may contain plaintext; retain them privately and rotate provider credentials if previous database access was suspect.</Callout>

  {:else if sectionId === "self-hosting"}
    <h1>Installation &amp; Self-Hosting</h1>
    <p class="lead">Choose a local setup for your own device or a production setup with HTTPS for your team.</p>
    <div class="guide-links">
      <a href="#native-hosting"><strong>Native Linux / macOS</strong><span>No containers; local PostgreSQL</span></a>
      <a href="#native-hosting"><strong>Android / Termux</strong><span>Experimental ARM64 local hosting</span></a>
      <a href="#backups"><strong>Backups &amp; updates</strong><span>Protect your data before upgrading</span></a>
      <a href={upstream + "/releases"}><strong>Official releases</strong><span>Check for published production bundles</span></a>
    </div>
    <h2>Local containers: Linux, macOS, WSL</h2>
    <p>Install Git and a supported container engine. Clone the current source repository and run the automated launcher:</p>
    <CodeBlock lang="bash" code={`git clone ${source}.git
cd trestle
./run.sh`} />
    <h2>Windows (PowerShell)</h2>
    <p>Run PowerShell as your normal Windows user. Install Git and ensure your device meets the <a href="https://docs.docker.com/desktop/setup/install/windows-install/">Docker Desktop system requirements</a>. WSL users can also follow the Linux instructions. For a new checkout:</p>
    <CodeBlock lang="powershell" code={`git clone --branch ${version} --depth 1 ${source}.git
if ($LASTEXITCODE -eq 0) { Set-Location trestle; .\\run.ps1 }`} />
    <p>Already cloned? Open the existing directory, check <code>git status</code>, update with <code>git pull --ff-only</code> if appropriate, then run <code>.\run.ps1</code>. Do not clone into a non-empty folder again.</p>
    <h3>Docker Desktop installation failed</h3>
    <p>Check the actual WinGet error with <code>winget --open-logs</code>. Use <code>wsl --status</code> and <code>wsl --update</code> to check WSL 2. If WSL is not installed, follow the <a href="https://learn.microsoft.com/windows/wsl/install">Microsoft WSL instructions</a>. Restart only when Windows or the installer requires it. If WinGet cannot install Docker, use Docker's official installer in per-user mode, open Docker Desktop, complete the first-run prompts, and verify <code>docker info</code> and <code>docker compose version</code> before retrying.</p>
    <h3>Use PostgreSQL without Docker</h3>
    <p>Create a dedicated PostgreSQL database and role on an existing server. Put its encoded connection URL in <code>DATABASE_URL</code> in the checkout's <code>.env</code> (or set it in your PowerShell session if not configured in that file), then run:</p>
    <CodeBlock lang="powershell" code={`.\\run.ps1 -ExternalDatabase`} />
    <p>The runner retains the external database choice and does not install Docker or manage that server's password or lifecycle. Read the <a href={source + "/blob/main/docs/windows-setup.md"}>Windows setup guide</a> for troubleshooting.</p>
    <p>Follow first-time setup, then open <a href="http://127.0.0.1:3000">http://127.0.0.1:3000</a> on the hosting device. The launcher checks dependencies, applies migrations and bootstraps the first account.</p>
    <h2>Production: Docker Compose or rootless Podman</h2>
    <p>The official release installer requires a published release containing the verified deployment bundle, checksum, image digest and installer. Check the official releases before using this command:</p>
    <CodeBlock lang="bash" code={`installer=$(curl -fsSL --proto '=https' --proto-redir '=https' ${upstream}/releases/latest/download/trestle-install.sh) && bash -c "$installer"`} />
    <p>With Podman 5.4+ on Linux, cgroup v2 and a systemd user session, use <code>TRESTLE_RUNTIME=podman</code> before the installer invocation. If a production bundle has not been published, follow the <a href={source + "/blob/main/docs/operations.md#build-and-operate-from-source"}>source build instructions</a> rather than assuming a Docker tag exists.</p>
    <p>In production use HTTPS before signing in, point a host reverse proxy at <code>127.0.0.1:3000</code>, and configure <strong>Settings → Domains</strong> as an instance operator. A bundled Caddy proxy is also available for a fresh installation.</p>
    <Callout type="warning">Verify a PostgreSQL backup and inspect the running database's actual data mount before recreating or upgrading containers. See <a href="#backups">backup and recovery</a> and the <a href={source + "/blob/main/docs/operations.md"}>full operations guide</a>.</Callout>

  {:else if sectionId === "native-hosting"}
    <h1>Native Hosting &amp; Android</h1>
    <p class="lead">Run Trestle directly on your device with no Docker and no system-wide PostgreSQL service.</p>
    <h2>Linux or macOS</h2>
    <p>Install Git, Bash, OpenSSL, PostgreSQL 18 server and client tools, and the Go/Node/npm versions required by the checkout. PostgreSQL tools must be on PATH. The current source requires Go 1.27.5 or compatible patched tooling, Node 24.21+ within major 24 and npm 11.19+ within major 11. Run as a regular user.</p>
    <CodeBlock lang="bash" code={`git clone ${source}.git
cd trestle
go version
node --version
npm --version
./run-native.sh`} />
    <h2>Android ARM64 via Termux (experimental)</h2>
    <p>Install Termux from its <a href="https://github.com/termux/termux-app">official distribution</a>. Keep the repository and database in Termux's private home directory, not Android shared storage. Do not run as root.</p>
    <CodeBlock lang="bash" code={`pkg update
pkg upgrade
pkg install git golang nodejs-lts npm postgresql openssl
git clone ${source}.git
cd trestle
go version
node --version
npm --version
bash run-native.sh`} />
    <Callout type="warning" title="Experimental platform">Termux package versions and native frontend dependencies can lag behind the required toolchain. Wait for compatible official packages rather than bypassing checks. Physical Android and macOS execution is not yet verified; for production, use a tested Linux server instead.</Callout>
    <h2>Start, stop and manage</h2>
    <p>The first launch creates private instance configuration, a unique database password and a 256-bit integration key, then builds, migrates and prompts for an operator. Open <a href="http://127.0.0.1:3000">http://127.0.0.1:3000</a>. Keep the terminal open; Ctrl-C stops the app.</p>
    <CodeBlock lang="bash" code={`./run-native.sh serve
./run-native.sh status
./run-native.sh stop
./run-native.sh operator resetpassword
./run-native.sh operator adduser`} />
    <p>On Termux use <code>bash run-native.sh</code> instead. Data and private configuration live at <code>$HOME/.local/share/trestle-native</code> (or the configured XDG data directory). Set <code>TRESTLE_NATIVE_DIR</code>, <code>TRESTLE_NATIVE_DB_PORT</code> and <code>TRESTLE_NATIVE_WEB_PORT</code> before first setup to create a separate instance. Use the same directory on every later invocation.</p>
    <p>Stop the app before rebuilding. Back up the database and private configuration before upgrading. <a href="#backups">Read the backup and recovery guide.</a></p>
    <p>If an installation fails, inspect the private PostgreSQL log, verify tool versions and ports, and consult the <a href={source + "/blob/main/docs/native-hosting.md"}>full native hosting guide</a>. Never delete the data directory to fix a startup issue.</p>

  {:else if sectionId === "backups"}
    <h1>Backup, Export &amp; Recovery</h1>
    <p class="lead">Keep your data portable, maintain verified full-instance backups, and recover without overwriting the original database.</p>
    <h2>Choose the right export</h2>
    <ul>
      <li><strong>Workspace JSON:</strong> Settings → Workspace → Data export &amp; backup. Includes workspace, members, projects/tasks, planning, documents and boards; omits instance secrets and state.</li>
      <li><strong>Project JSON:</strong> Open the project edit dialog to export project data.</li>
      <li><strong>Time reports CSV:</strong> Apply a date range and filters, then choose Export CSV.</li>
      <li><strong>Full recovery:</strong> PostgreSQL custom-format dump together with protected configuration, encryption keys and release identity.</li>
    </ul>
    <Callout type="note" title="Import limitations">There is no general workspace JSON/CSV import or in-app full database restore. Individual document and board formats have their own export/import capabilities. Use a verified PostgreSQL dump for full-instance recovery.</Callout>
    <h2>Native backup</h2>
    <CodeBlock lang="bash" code={`./run-native.sh backup
./run-native.sh backup "$HOME/trestle-verified.dump"`} />
    <p>The runner refuses to overwrite an existing backup. Protect your dumps and matching <code>instance.env</code> separately. Rehearse restoration before relying on it.</p>
    <h2>Native recovery into a new database</h2>
    <p>Stop the original app, preserve its data, and use a new private directory. Copy the matching configuration from secure storage and edit only the ports in the copy to unused values. Do not copy the PostgreSQL data directory.</p>
    <CodeBlock lang="bash" code={`recovery="$HOME/trestle-recovery"
mkdir -m 700 "$recovery"
cp "$HOME/.local/share/trestle-native/instance.env" "$recovery/instance.env"
chmod 600 "$recovery/instance.env"
# Edit POSTGRES_PORT and WEB_PORT in the recovery copy.
TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh restore "$HOME/trestle-verified.dump"
TRESTLE_NATIVE_DIR="$recovery" ./run-native.sh`} />
    <p>Use the release that produced the dump. Sign in, check your data, and only then plan a cutover. On Termux, invoke the script through Bash.</p>
    <h2>Docker Compose or Podman backup</h2>
    <p>From the production deployment directory, create a new dump with a unique filename.</p>
    <CodeBlock lang="bash" code={`umask 077
dump="trestle-$(date +%Y%m%d-%H%M%S).dump"
( set -o noclobber; docker compose -p trestle-production exec -T db pg_dump -U trestle -Fc trestle > "$dump" )
# For Podman, use: podman exec trestle-db pg_dump -U trestle -Fc trestle
pg_restore --list "$dump"`} />
    <p>Verify command success, store a protected copy of deployment files and the encryption key, and rehearse in a separate Compose project or fresh Podman database. The <a href={source + "/blob/main/docs/operations.md#back-up-and-restore"}>operations guide</a> has exact commands.</p>
    <Callout type="danger" title="Trusted backups only">Database dumps may contain executable database objects. Restore only a trusted dump into an empty, isolated database. Never overwrite the original or delete its volume before verifying recovery.</Callout>

  {/if}
</div>

<style>
  .lead {
    font-size: 1.15rem;
    line-height: 1.6;
    color: var(--text-secondary);
    margin-bottom: 1.75rem;
  }

  .prose {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .guide-links {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: 0.75rem;
    margin: 1.25rem 0 1.5rem;
  }
  .guide-links a {
    display: grid;
    gap: 0.3rem;
    min-height: 44px;
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--surface-raised);
    color: var(--text);
  }
  .guide-links a:hover, .guide-links a:focus-visible {
    border-color: var(--accent);
  }
  .guide-links span {
    color: var(--text-secondary);
    font-size: 0.88rem;
  }
  .manual-table {
    width: 100%;
    border-collapse: collapse;
    margin: 1.5rem 0 2rem;
    font-size: 0.92rem;
  }

  .manual-table th {
    text-align: left;
    padding: 0.75rem 1rem;
    background: var(--surface-sunken);
    border-bottom: 2px solid var(--line);
    color: var(--text);
    font-weight: 600;
  }

  .manual-table td {
    padding: 0.85rem 1rem;
    border-bottom: 1px solid var(--line);
    color: var(--text-secondary);
    vertical-align: top;
  }

  .manual-table tr:hover td {
    background: var(--hover);
  }

  .key-example-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.35rem 0.85rem;
    border-radius: var(--radius-sm);
    background: var(--surface-raised);
    border: 1px solid var(--border);
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: 1.1rem;
    margin: 0.5rem 0 1rem;
    box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.1);
  }

  .key-example-badge .prefix {
    color: var(--accent);
  }

  .key-example-badge .divider {
    color: var(--text-muted);
    margin: 0 0.15rem;
  }

  .key-example-badge .num {
    color: var(--text);
  }

  .screenshot-container {
    margin: 1.5rem 0 2rem;
    width: 100%;
  }

  .app-screenshot-preview {
    width: 100%;
    height: auto;
    border-radius: var(--radius-lg);
    border: 1px solid var(--line);
    box-shadow: 0 14px 36px -10px light-dark(oklch(0 0 0 / 0.15), oklch(0 0 0 / 0.5));
    display: block;
  }

  kbd {
    display: inline-block;
    padding: 0.15rem 0.45rem;
    font-size: 0.82em;
    font-family: var(--font-mono);
    background: var(--surface-raised);
    border: 1px solid var(--border);
    border-radius: 4px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
    color: var(--text);
  }
</style>
