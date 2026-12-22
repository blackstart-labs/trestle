export interface DocSection {
  id: string;
  title: string;
  category: string;
  badge?: string;
  summary: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
}

export const SECTIONS: DocSection[] = [
  {
    id: "home",
    title: "Home",
    category: "Getting Started",
    summary: "Explore the Trestle workspace and find guides for working with your team or running your own instance.",
    metaTitle: "Trestle — Self-Hosted Workspace for Projects, Tasks & Knowledge",
    metaDescription: "Open-source, privacy-first team workspace combining Kanban boards, live task time tracking, milestone roadmaps, and chat integrations without SaaS complexity.",
    keywords: [
      "trestle",
      "self-hosted project management",
      "open source task manager",
      "kanban board",
      "svelte 5",
      "go project management",
      "privacy-first issue tracker",
      "self-hosted linear alternative",
      "self-hosted jira alternative"
    ]
  },
  {
    id: "getting-started",
    title: "Welcome & Core Concepts",
    category: "Getting Started",
    summary: "Understanding Trestle: instances, workspaces, projects, and the unified task identity.",
    metaTitle: "Welcome & Core Architecture Concepts | Trestle Documentation",
    metaDescription: "Explore Trestle's core architecture: independent instances, multi-tenant workspaces, canonical prefix keys, and atomic task identifiers without SaaS telemetry.",
    keywords: [
      "trestle architecture",
      "core concepts",
      "self-hosted instance",
      "multi-tenant workspaces",
      "atomic task identity",
      "task hierarchy"
    ]
  },
  {
    id: "quickstart-guide",
    title: "First Steps & Sign-In",
    category: "Getting Started",
    badge: "Quickstart",
    summary: "Logging in, initial admin setup, first workspace creation, and navigating the interface.",
    metaTitle: "Quickstart Guide: First Steps & Sign-In | Trestle Documentation",
    metaDescription: "Step-by-step setup guide for Trestle: initial administrator login, password security, creating your first workspace, and defining project prefixes.",
    keywords: [
      "trestle quickstart",
      "first steps",
      "admin login",
      "create workspace",
      "initial setup",
      "project onboarding"
    ]
  },
  {
    id: "release-notes",
    title: "What's new in v0.4.0",
    category: "Getting Started",
    badge: "v0.4.0",
    summary: "Project-only member access, secure assignment, profile avatars and safe database upgrades.",
    metaTitle: "Trestle v0.4.0 Release Notes | Trestle Documentation",
    metaDescription: "Discover what's new in Trestle v0.4.0 and how to upgrade safely.",
    keywords: [
      "release notes",
      "changelog",
      "upgrade",
      "0.4.0"
    ]
  },
  {
    id: "workspaces",
    title: "Workspace Management",
    category: "Workspaces & Teams",
    summary: "Creating, switching, and organizing isolated workspaces for teams and clients.",
    metaTitle: "Workspace Management & Team Isolation | Trestle Documentation",
    metaDescription: "Learn how to manage isolated workspaces in Trestle. Partition projects, tasks, custom statuses, and members for distinct teams, clients, and departments.",
    keywords: [
      "workspace management",
      "team isolation",
      "multi-tenant workspaces",
      "workspace switcher",
      "client workspaces",
      "workspace settings"
    ]
  },
  {
    id: "members-roles",
    title: "Members, Roles & Access",
    category: "Workspaces & Teams",
    badge: "Roles",
    summary: "Manage member roles, whole-workspace and selected-project access, and ownership transfer.",
    metaTitle: "Team Members, Permission Tiers & Role Access | Trestle Documentation",
    metaDescription: "Detailed guide to Trestle's role-based access control (RBAC). Configure roles, grant access to the whole workspace or specific projects, and manage existing instance users.",
    keywords: [
      "workspace members",
      "role based access control",
      "rbac",
      "permission tiers",
      "workspace owner",
      "project access",
      "project-only members",
      "add existing users",
      "ownership transfer"
    ]
  },
  {
    id: "integrations",
    title: "Chat Integrations & Security",
    category: "Workspaces & Teams",
    summary: "Connect Telegram topic threads, Discord and Slack; test notifications, secure saved credentials and rotate keys.",
    metaTitle: "Chat Integrations & Credential Encryption | Trestle Documentation",
    metaDescription: "Configure Telegram, Slack and Discord per project and protect credentials with AES-256-GCM.",
    keywords: [
      "telegram",
      "discord",
      "slack",
      "webhook",
      "bot",
      "AES-256-GCM",
      "encryption",
      "key rotation"
    ]
  },
  {
    id: "projects",
    title: "Projects & Prefix Keys",
    category: "Projects & Planning",
    summary: "Setting up projects, configuring unique prefixes (e.g. TR-1), and project lifecycles.",
    metaTitle: "Projects & Canonical Prefix Keys | Trestle Documentation",
    metaDescription: "Configure projects in Trestle with atomic human-readable prefix keys (e.g. API-1, WEB-42). Manage project lifecycles, statuses, and team assignments.",
    keywords: [
      "project management",
      "prefix keys",
      "atomic task keys",
      "issue identifiers",
      "project planning",
      "project lifecycle"
    ]
  },
  {
    id: "project-dashboard",
    title: "Dashboard & Progress Rails",
    category: "Projects & Planning",
    summary: "Visual progress rails, honest deadline tracking, completion math, and workload overviews.",
    metaTitle: "Project Dashboard & Progress Rails | Trestle Documentation",
    metaDescription: "Understand project health at a glance with Trestle's visual progress rails, deadline milestone completion math, honest velocity metrics, and team workload.",
    keywords: [
      "project dashboard",
      "progress rails",
      "completion math",
      "milestone velocity",
      "deadline tracking",
      "workload overview"
    ]
  },
  {
    id: "planning",
    title: "Planning, OKRs & Cycles",
    category: "Projects & Planning",
    badge: "Roadmap",
    summary: "Goals, objectives, key results, cycles, and modules linked directly to canonical tasks.",
    metaTitle: "Planning, OKRs, Cycles & Modules | Trestle Documentation",
    metaDescription: "Organize high-level goals, objectives, measurable key results, sprint cycles, and feature modules with automatic task completion rollups.",
    keywords: [
      "planning",
      "okr",
      "goals",
      "objectives",
      "key results",
      "cycles",
      "modules",
      "roadmap"
    ]
  },
  {
    id: "tasks-overview",
    title: "Tasks & Human Keys",
    category: "Tasks & Workflows",
    summary: "Creating tasks, atomic human identifiers, priorities, due dates, and estimates.",
    metaTitle: "Tasks & Atomic Human Identifiers | Trestle Documentation",
    metaDescription: "Master task tracking in Trestle. Create tasks with atomic keys, customize urgency priorities, due dates, time estimates, and rich Markdown specifications.",
    keywords: [
      "task management",
      "atomic human keys",
      "task priorities",
      "due dates",
      "markdown task editor",
      "task estimates",
      "issue tracking"
    ]
  },
  {
    id: "list-and-board",
    title: "List & Kanban Views",
    category: "Tasks & Workflows",
    badge: "Dual View",
    summary: "Switching between dense tabular list and visual Kanban board with inline editing.",
    metaTitle: "Interactive List & Kanban Board Views | Trestle Documentation",
    metaDescription: "Switch seamlessly between dense tabular lists and visual drag-and-drop Kanban boards with inline status editing, live timers, and keyboard navigation.",
    keywords: [
      "kanban board",
      "tabular list view",
      "drag and drop tasks",
      "dual view",
      "inline editing",
      "task triage",
      "agile board"
    ]
  },
  {
    id: "custom-statuses",
    title: "Workflow Statuses",
    category: "Tasks & Workflows",
    summary: "Custom status pipelines mapped to 5 canonical categories with delete remap safeguards.",
    metaTitle: "Workflow Statuses & Category Pipelines | Trestle Documentation",
    metaDescription: "Create custom workflow statuses mapped to 5 canonical categories (Backlog, Todo, Started, Completed, Cancelled) with safe delete remapping safeguards.",
    keywords: [
      "workflow statuses",
      "custom pipelines",
      "status categories",
      "status remapping",
      "backlog todo in-progress done",
      "lifecycle mapping"
    ]
  },
  {
    id: "task-details",
    title: "Task Drawer & Subtasks",
    category: "Tasks & Workflows",
    summary: "Side drawer details, checklist subtasks, multi-assignees, and tag labels.",
    metaTitle: "Task Detail Drawer, Checklists & Subtasks | Trestle Documentation",
    metaDescription: "Inspect tasks in a non-disruptive slide-out drawer. Manage checklist subtasks, multi-assignees, tag labels, and file attachments without losing context.",
    keywords: [
      "task detail drawer",
      "subtask checklist",
      "task assignees",
      "labels badges",
      "task slideout",
      "inline editing"
    ]
  },
  {
    id: "time-tracking",
    title: "Live Time Tracking & Reports",
    category: "Tasks & Workflows",
    badge: "Live",
    summary: "Server-authoritative timer with pause/resume, timesheet logging, and CSV time reports.",
    metaTitle: "Live Time Tracking, Pause/Resume & Timesheet Reports | Trestle Documentation",
    metaDescription: "Track work in real-time with Trestle's server-authoritative stopwatch, pause/resume support, timesheet history logging, and CSV exportable time reports.",
    keywords: [
      "live time tracking",
      "task stopwatch",
      "pause resume timer",
      "time reports",
      "csv timesheet export",
      "billable hours",
      "project time tracking"
    ]
  },
  {
    id: "collaboration",
    title: "Comments & Activity Stream",
    category: "Tasks & Workflows",
    summary: "Real-time task discussions, change history audit trail, and team updates.",
    metaTitle: "Comments, Activity Stream & Webhook Alerts | Trestle Documentation",
    metaDescription: "Collaborate with real-time task discussions, complete audit activity streams, and instant webhook notifications to Telegram forum topics, Slack, and Discord.",
    keywords: [
      "task comments",
      "activity stream",
      "audit trail",
      "team collaboration",
      "telegram bot topic",
      "discord webhook",
      "slack notifications"
    ]
  },
  {
    id: "command-palette",
    title: "Command Palette & Search",
    category: "Productivity",
    badge: "⌘K",
    summary: "Instant keyboard navigation, global search, and keyboard shortcuts.",
    metaTitle: "Command Palette (⌘K) & Keyboard Shortcuts | Trestle Documentation",
    metaDescription: "Navigate your workspace at the speed of thought. Use Trestle's universal Command Palette (Ctrl+K / Cmd+K) for instant global search and keyboard workflows.",
    keywords: [
      "command palette",
      "keyboard shortcuts",
      "cmd k",
      "quick switcher",
      "global search",
      "power user shortcuts",
      "keyboard-first"
    ]
  },
  {
    id: "personalization",
    title: "Themes & Appearance",
    category: "Productivity",
    summary: "Customizing your workspace: light/dark modes, accent color presets, and accessibility.",
    metaTitle: "Themes, Accent Presets & Accessibility | Trestle Documentation",
    metaDescription: "Personalize your workspace with high-contrast light and dark themes, 6 curated accent color presets, custom user/workspace avatars, and WCAG 2.2 AA standards.",
    keywords: [
      "themes",
      "dark mode",
      "light mode",
      "accent color presets",
      "custom avatars",
      "wcag 2.2 aa accessibility",
      "workspace styling"
    ]
  },
  {
    id: "boards",
    title: "Diagrams & Whiteboards",
    category: "Productivity",
    badge: "Visual",
    summary: "Visual architecture diagrams and infinite whiteboard canvases with import/export, grid & list views.",
    metaTitle: "Diagrams & Whiteboards: Visual Architecture & Sketching | Trestle Documentation",
    metaDescription: "Design system architectures, flowcharts, and brainstorm on infinite digital whiteboards with vector shapes, full XML/JSON export, and persistent properties palettes.",
    keywords: [
      "diagrams",
      "whiteboard",
      "flowcharts",
      "architecture diagram",
      "visual collaboration",
      "infinite canvas",
      "svg export",
      "grid view",
      "list view"
    ]
  },
  {
    id: "documents",
    title: "Documents & Knowledge Base",
    category: "Productivity",
    badge: "Knowledge",
    summary: "Trilium-inspired 3-pane note hierarchy with markdown editor, bi-directional backlinks, and tags.",
    metaTitle: "Documents & Knowledge Base: 3-Pane Markdown Notes | Trestle Documentation",
    metaDescription: "Organize team knowledge with Trilium-inspired nested note trees, bi-directional backlinks, live markdown editing, reading statistics, and safe sub-tree deletion.",
    keywords: [
      "documents",
      "knowledge base",
      "markdown notes",
      "trilium alternative",
      "note tree",
      "backlinks",
      "wiki links",
      "nested notes"
    ]
  },
  {
    id: "self-hosting",
    title: "Installation & Self-Hosting",
    category: "Deployment",
    summary: "Compare local, Windows/WSL, Docker Compose, Podman, Linux/macOS native, Android/Termux and production HTTPS options.",
    metaTitle: "Installation & Self-Hosting Guide | Trestle Documentation",
    metaDescription: "Install Trestle locally or on a server with Docker, rootless Podman, native PostgreSQL or Android Termux. Configure HTTPS and upgrade safely.",
    keywords: [
      "self-hosting trestle",
      "docker deployment",
      "docker compose",
      "postgresql setup",
      "cloudflare tunnel",
      "homelab project management",
      "production deployment"
    ]
  },
  {
    id: "native-hosting",
    title: "Native Hosting & Android",
    category: "Deployment",
    badge: "Native",
    summary: "Run without containers on Linux/macOS; experimental ARM64 Android Termux setup and troubleshooting.",
    metaTitle: "Native Self-Hosting & Termux Guide | Trestle Documentation",
    metaDescription: "Install Trestle without Docker using a private PostgreSQL cluster on Linux, macOS, or experimental Android Termux.",
    keywords: [
      "termux",
      "android",
      "native",
      "linux",
      "macos",
      "postgresql",
      "no docker"
    ]
  },
  {
    id: "backups",
    title: "Backup, Export & Recovery",
    category: "Deployment",
    summary: "Export workspace JSON and CSV reports, safely back up PostgreSQL, restore into an isolated database and retain encryption keys.",
    metaTitle: "Backup, Export & Recovery Guide | Trestle Documentation",
    metaDescription: "Protect Trestle data with verified PostgreSQL dumps, source and native recovery instructions, and portable exports.",
    keywords: [
      "backup",
      "restore",
      "export",
      "import",
      "json",
      "csv",
      "pg_dump",
      "pg_restore",
      "recovery"
    ]
  },
];

export const CATEGORIES = [
  "Getting Started",
  "Workspaces & Teams",
  "Projects & Planning",
  "Tasks & Workflows",
  "Productivity",
  "Deployment"
];

export function getSectionSEO(id: string): {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  category: string;
  ogType: string;
} {
  const section = SECTIONS.find(s => s.id === id) || SECTIONS[0];
  const isHome = section.id === "home";
  return {
    title: section.metaTitle,
    description: section.metaDescription,
    keywords: section.keywords.join(", "),
    canonical: isHome ? "https://tresstle.vercel.app/" : `https://tresstle.vercel.app/#${section.id}`,
    category: section.category,
    ogType: isHome ? "website" : "article"
  };
}
