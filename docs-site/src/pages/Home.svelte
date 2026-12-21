<script lang="ts">
  import packageInfo from "../../package.json";

  interface Props {
    onnavigate: (sectionId: string) => void;
    ontoggleTheme: () => void;
    theme: "light" | "dark";
    onopenSearch: () => void;
  }

  let { onnavigate, ontoggleTheme, theme, onopenSearch }: Props = $props();

  const previews = [
    {
      id: "board",
      name: "Board",
      description: "Move work through your own workflow, with clear priorities and due dates.",
      alt: "Trestle project board showing website launch tasks grouped by workflow status.",
      section: "list-and-board",
      guide: "Explore boards"
    },
    {
      id: "list",
      name: "Task list",
      description: "Keep the details of every task, from its owner to its current status, in one view.",
      alt: "Trestle task list showing website launch task names, priority, due dates, owners and status.",
      section: "tasks-overview",
      guide: "Explore tasks"
    },
    {
      id: "dashboard",
      name: "Dashboard",
      description: "See what needs your attention across projects, without losing sight of progress.",
      alt: "Trestle workspace dashboard showing project progress, assigned tasks and deadlines.",
      section: "project-dashboard",
      guide: "Explore dashboards"
    }
  ] as const;

  let previewIndex = $state(0);
  let preview = $derived(previews[previewIndex]);

  const guideGroups = [
    {
      title: "Get started",
      description: "From your first sign-in to a working project.",
      links: [
        { section: "getting-started", title: "How Trestle works" },
        { section: "quickstart-guide", title: "Create your first workspace" },
        { section: "projects", title: "Set up a project" }
      ]
    },
    {
      title: "Work with your team",
      description: "Organize tasks and keep the knowledge behind them.",
      links: [
        { section: "list-and-board", title: "Task lists and boards" },
        { section: "time-tracking", title: "Time tracking and reports" },
        { section: "documents", title: "Documents and knowledge" }
      ]
    },
    {
      title: "Run your own instance",
      description: "Install, secure and maintain Trestle yourself.",
      links: [
        { section: "self-hosting", title: "Installation and deployment" },
        { section: "native-hosting", title: "Native hosting and Termux" },
        { section: "backups", title: "Backup and recovery" }
      ]
    }
  ] as const;

  let mainContent: HTMLElement;

  function follow(event: MouseEvent, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onnavigate(id);
  }
</script>

<div class="home">
  <button class="skip-link" onclick={() => mainContent.focus()}>Skip to content</button>
  <header class="site-header">
    <div class="header-inner shell">
      <a class="wordmark" href="#home" onclick={(event) => follow(event, "home")} aria-label="Trestle home">
        <img src="/favicon.svg" alt="" width="30" height="30" />
        <span>Trestle</span>
      </a>

      <nav class="main-nav" aria-label="Main navigation">
        <a href="#getting-started" onclick={(event) => follow(event, "getting-started")}>Docs</a>
        <a href="#tasks-overview" onclick={(event) => follow(event, "tasks-overview")}>Workflows</a>
        <a href="#self-hosting" onclick={(event) => follow(event, "self-hosting")}>Self-hosting</a>
        <a href="#release-notes" onclick={(event) => follow(event, "release-notes")}>What's new</a>
      </nav>

      <div class="header-actions">
        <button class="header-search" onclick={onopenSearch} aria-label="Search documentation">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" />
          </svg>
          <span>Search</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button class="icon-button" onclick={ontoggleTheme} aria-label="Toggle theme" title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
          {#if theme === "dark"}
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
              <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" />
            </svg>
          {:else}
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />
            </svg>
          {/if}
        </button>
        <a class="icon-button github-button" href="https://github.com/blackstart-labs/trestle" aria-label="Trestle on GitHub">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.44 9.8 8.21 11.38.6.11.82-.26.82-.58 0-.28-.01-1.22-.01-2.23-3.01.55-3.79-.74-4.03-1.42-.13-.34-.72-1.41-1.23-1.69-.42-.23-1.02-.79-.02-.8.95-.02 1.62.87 1.85 1.23 1.08 1.81 2.8 1.3 3.49.99.11-.79.42-1.3.76-1.6-2.66-.3-5.46-1.34-5.46-5.93 0-1.3.46-2.38 1.23-3.22-.12-.3-.54-1.52.12-3.18 0 0 1-.32 3.3 1.23a11.46 11.46 0 0 1 6 0c2.3-1.56 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.6-2.81 5.62-5.49 5.93.43.37.81 1.1.81 2.22 0 1.61-.01 2.9-.01 3.3 0 .32.22.7.83.58A12.02 12.02 0 0 0 24 12C24 5.37 18.63 0 12 0Z" />
          </svg>
        </a>
      </div>
    </div>
  </header>

  <main class="shell" id="home-content" tabindex="-1" bind:this={mainContent}>
    <section class="hero" aria-labelledby="home-title">
      <div class="hero-title">
        <p class="intro-line">Open-source workspace <span aria-hidden="true">/</span> Self-hosted</p>
        <h1 id="home-title">Keep work<br class="desktop-break" /> in view.</h1>
      </div>
      <div class="hero-copy">
        <p>Plan projects, move tasks forward, track time, and keep team knowledge together. Run it on your own infrastructure.</p>
        <div class="hero-actions">
          <a class="primary-button" href="#self-hosting" onclick={(event) => follow(event, "self-hosting")}>
            Install Trestle <span aria-hidden="true">→</span>
          </a>
          <a class="secondary-button" href="#quickstart-guide" onclick={(event) => follow(event, "quickstart-guide")}>Read the guide</a>
        </div>
      </div>
    </section>

    <section class="product" aria-label="Product previews">
      <div class="preview-bar">
        <div class="preview-controls" role="group" aria-label="Choose a product view">
          {#each previews as item, index (item.id)}
            <button class:active={previewIndex === index} aria-pressed={previewIndex === index} onclick={() => (previewIndex = index)}>
              <span class="view-icon" aria-hidden="true">
                {#if item.id === "board"}
                  <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="3" width="16" height="14" rx="2" /><path d="M7.5 3v14m5-14v14" /></svg>
                {:else if item.id === "list"}
                  <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M7 5h10M7 10h10M7 15h10M3 5h.5M3 10h.5M3 15h.5" /></svg>
                {:else}
                  <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="6" height="6" rx="1.5" /><rect x="12" y="2" width="6" height="6" rx="1.5" /><rect x="2" y="12" width="6" height="6" rx="1.5" /><rect x="12" y="12" width="6" height="6" rx="1.5" /></svg>
                {/if}
              </span>
              <span>{item.name}</span>
            </button>
          {/each}
        </div>
        <span class="example-label">Example workspace</span>
      </div>

      <div class="preview-frame">
        <picture>
          <source media="(max-width: 640px)" srcset={"/assets/product/" + preview.id + "-" + theme + "-mobile.webp"} />
          <img
            src={"/assets/product/" + preview.id + "-" + theme + ".webp"}
            alt={preview.alt}
            width="1440"
            height="900"
            fetchpriority="high"
          />
        </picture>
      </div>

      <div class="preview-caption">
        <p>{preview.description}</p>
        <a href={"#" + preview.section} onclick={(event) => follow(event, preview.section)}>{preview.guide} <span aria-hidden="true">→</span></a>
      </div>
    </section>

    <section class="guide-section" aria-labelledby="guide-title">
      <div class="section-heading">
        <h2 id="guide-title">Make it yours.</h2>
        <p>Everything you need to get up and running, work with your team, and manage your instance.</p>
      </div>

      <div class="guide-grid">
        {#each guideGroups as group}
          <article class="guide-group">
            <h3>{group.title}</h3>
            <p>{group.description}</p>
            <ul>
              {#each group.links as link}
                <li>
                  <a href={"#" + link.section} onclick={(event) => follow(event, link.section)}>
                    <span>{link.title}</span><span aria-hidden="true">→</span>
                  </a>
                </li>
              {/each}
            </ul>
          </article>
        {/each}
      </div>
    </section>

    <section class="release-strip" aria-labelledby="release-title">
      <div>
        <p class="release-version">v{packageInfo.version}</p>
        <h2 id="release-title">A stronger foundation.</h2>
        <p>Native hosting, safer integrations, database recovery, and better small-screen workflows.</p>
      </div>
      <a class="secondary-button" href="#release-notes" onclick={(event) => follow(event, "release-notes")}>Read release notes <span aria-hidden="true">→</span></a>
    </section>
  </main>

  <footer class="site-footer">
    <div class="shell footer-inner">
      <a class="wordmark" href="#home" onclick={(event) => follow(event, "home")} aria-label="Trestle home">
        <img src="/favicon.svg" alt="" width="26" height="26" />
        <span>Trestle</span>
      </a>
      <p>Open source under AGPL-3.0.</p>
      <nav aria-label="Footer navigation">
        <a href="#getting-started" onclick={(event) => follow(event, "getting-started")}>Documentation</a>
        <a href="#release-notes" onclick={(event) => follow(event, "release-notes")}>Changelog</a>
        <a href="https://github.com/blackstart-labs/trestle">GitHub</a>
      </nav>
    </div>
  </footer>
</div>

<style>
  .home {
    min-height: 100vh;
    background: var(--ground);
    color: var(--text);
  }

  .shell {
    width: min(100% - 4rem, 76rem);
    margin-inline: auto;
    min-width: 0;
  }

  :is(a, button):focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
  }

  .skip-link {
    position: fixed;
    top: .5rem;
    left: .5rem;
    padding: .65rem 1rem;
    transform: translateY(-150%);
    background: var(--surface-raised);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    font: inherit;
    cursor: pointer;
    z-index: 100;
  }

  .skip-link:focus {
    transform: none;
  }

  main:focus {
    outline: none;
  }

  .site-header {
    border-bottom: 1px solid var(--line);
    background: var(--ground);
  }

  .header-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1.25rem;
    min-height: 72px;
    padding-block: .5rem;
  }

  .wordmark {
    display: inline-flex;
    align-items: center;
    gap: .6rem;
    min-height: 44px;
    text-decoration: none;
    font-size: 1.21rem;
    font-weight: 680;
    letter-spacing: -.035em;
    color: var(--text);
    flex-shrink: 0;
  }

  .wordmark img {
    flex-shrink: 0;
    display: block;
  }

  .main-nav, .header-actions {
    display: flex;
    align-items: center;
    gap: .25rem;
  }

  .main-nav a, .icon-button, .header-search {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    color: var(--text-secondary);
    border-radius: var(--radius-sm);
    font: inherit;
    font-size: .92rem;
    font-weight: 520;
    text-decoration: none;
    padding: .45rem .7rem;
  }

  .main-nav a:hover, .icon-button:hover, .header-search:hover {
    color: var(--text);
    background: var(--hover);
  }

  .icon-button, .header-search {
    background: transparent;
    border: 1px solid transparent;
    cursor: pointer;
  }

  .icon-button {
    min-width: 44px;
    padding: .5rem;
  }

  .header-search {
    border-color: var(--line);
    gap: .5rem;
    justify-content: flex-start;
    padding-inline: .75rem;
  }

  kbd {
    font-family: var(--font-mono);
    font-size: .7rem;
    color: var(--text-secondary);
    border: 1px solid var(--line);
    border-radius: var(--radius-xs);
    padding: .1rem .3rem;
    white-space: nowrap;
  }

  .hero {
    padding-block: clamp(2.5rem, 6vw, 5rem) clamp(1.75rem, 4vw, 3rem);
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, .8fr);
    align-items: end;
    gap: clamp(1.75rem, 6vw, 6rem);
  }

  .intro-line {
    color: var(--text-secondary);
    font-family: var(--font-mono);
    font-size: .84rem;
    letter-spacing: -.015em;
    margin-bottom: .95rem;
  }

  .intro-line span {
    color: var(--accent);
    padding-inline: .15rem;
  }

  h1 {
    font-size: clamp(3.45rem, 6.8vw, 6.45rem);
    font-weight: 530;
    letter-spacing: -.072em;
    line-height: .99;
    text-wrap: balance;
  }

  .hero-copy p {
    font-size: clamp(1.03rem, 1.5vw, 1.23rem);
    line-height: 1.6;
    color: var(--text-secondary);
    max-width: 30rem;
  }

  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: .65rem;
    margin-top: 1.65rem;
  }

  .primary-button, .secondary-button {
    display: inline-flex;
    justify-content: center;
    align-items: center;
    gap: .8rem;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: .68rem 1.05rem;
    min-height: 46px;
    color: var(--text);
    text-decoration: none;
    font-weight: 570;
    font-size: .96rem;
    line-height: 1.4;
    text-align: center;
  }

  .primary-button {
    background: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
  }

  .primary-button:hover {
    opacity: .88;
  }

  .secondary-button {
    background: var(--surface);
  }

  .secondary-button:hover {
    background: var(--hover);
    border-color: var(--accent);
  }

  .product {
    border: 1px solid var(--line);
    border-radius: var(--radius-xl);
    background: var(--surface);
    padding: .55rem;
  }

  .preview-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: .75rem;
    padding: .1rem .3rem .55rem;
  }

  .preview-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: .15rem;
    min-width: 0;
  }

  .preview-controls button {
    display: inline-flex;
    align-items: center;
    gap: .5rem;
    min-height: 44px;
    padding: .5rem .85rem;
    font: inherit;
    font-size: .92rem;
    font-weight: 560;
    line-height: 1.3;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text-secondary);
    cursor: pointer;
  }

  .preview-controls button:is(:hover, .active) {
    background: var(--hover);
    color: var(--text);
  }

  .preview-controls button.active {
    border-color: var(--line);
  }

  .preview-controls button.active .view-icon {
    color: var(--accent);
  }

  .view-icon {
    display: inline-flex;
    flex-shrink: 0;
  }

  .example-label {
    color: var(--text-secondary);
    font-size: .76rem;
    font-family: var(--font-mono);
    padding-inline: .5rem;
  }

  .preview-frame {
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface-sunken);
  }

  .preview-frame picture {
    display: block;
  }

  .preview-frame img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 1440 / 900;
    object-fit: contain;
  }

  .preview-caption {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: .9rem;
    padding: .55rem .85rem .1rem;
  }

  .preview-caption p {
    color: var(--text-secondary);
    font-size: .9rem;
  }

  .preview-caption a {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: .5rem;
    min-height: 44px;
    padding: .4rem;
    color: var(--accent);
    font-size: .9rem;
    font-weight: 570;
  }

  .guide-section {
    margin-block: clamp(3.5rem, 7vw, 6.5rem);
  }

  .section-heading {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 2rem;
    margin-bottom: 1.8rem;
  }

  .section-heading h2, .release-strip h2 {
    font-weight: 530;
    letter-spacing: -.055em;
    line-height: 1.15;
    font-size: clamp(2rem, 3.5vw, 3.2rem);
  }

  .section-heading p {
    color: var(--text-secondary);
    max-width: 29rem;
    font-size: 1rem;
    line-height: 1.65;
  }

  .guide-grid {
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .guide-group {
    padding: 1.6rem clamp(1rem, 2vw, 2rem) 1rem;
    display: flex;
    flex-direction: column;
  }

  .guide-group + .guide-group {
    border-left: 1px solid var(--line);
  }

  .guide-group:first-child {
    padding-left: 0;
  }

  .guide-group:last-child {
    padding-right: 0;
  }

  .guide-group h3 {
    font-weight: 580;
    font-size: 1.2rem;
    letter-spacing: -.03em;
  }

  .guide-group > p {
    font-size: .94rem;
    color: var(--text-secondary);
    margin: .6rem 0 1rem;
    min-height: 3rem;
  }

  .guide-group ul {
    list-style: none;
    margin-top: auto;
  }

  .guide-group li + li {
    border-top: 1px solid var(--line);
  }

  .guide-group li a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: .7rem;
    min-height: 48px;
    color: var(--text);
    font-weight: 520;
    font-size: .94rem;
    padding-block: .5rem;
  }

  .guide-group li a > span:last-child {
    color: var(--accent);
    flex-shrink: 0;
  }

  .guide-group li a:hover {
    color: var(--accent);
  }

  .release-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2rem;
    margin-bottom: clamp(3.5rem, 6vw, 5.5rem);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--surface);
    padding: clamp(1.4rem, 4vw, 3rem);
  }

  .release-strip h2 {
    font-size: clamp(1.65rem, 3vw, 2.5rem);
    margin-bottom: .55rem;
  }

  .release-strip p {
    color: var(--text-secondary);
    font-size: .95rem;
  }

  .release-strip .release-version {
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: .88rem;
    margin-bottom: .55rem;
  }

  .release-strip .secondary-button {
    flex-shrink: 0;
  }

  .site-footer {
    border-top: 1px solid var(--line);
    background: var(--surface-nav);
  }

  .footer-inner {
    padding-block: 1.15rem;
    display: flex;
    align-items: center;
    gap: 1.35rem;
    flex-wrap: wrap;
  }

  .footer-inner p {
    color: var(--text-secondary);
    font-size: .86rem;
  }

  .footer-inner nav {
    display: flex;
    flex-wrap: wrap;
    gap: .35rem 1rem;
    margin-left: auto;
  }

  .footer-inner nav a {
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    min-height: 44px;
    font-size: .86rem;
  }

  @media (max-width: 900px) {
    .header-inner { flex-wrap: wrap; gap: .2rem .7rem; }
    .main-nav { order: 3; flex-basis: 100%; flex-wrap: wrap; }
    .header-actions { margin-left: auto; }
    .hero { gap: 1.5rem; }
    .hero h1 { font-size: clamp(3rem, 7.7vw, 5rem); }
    .footer-inner nav { margin-left: 0; }
  }

  @media (max-width: 640px) {
    .shell { width: calc(100% - 2rem); }
    .header-inner { min-height: 0; }
    .header-actions { gap: 0; }
    .header-search { border-color: transparent; justify-content: center; min-width: 44px; padding: .5rem; }
    .header-search span, .header-search kbd { display: none; }
    .main-nav { gap: 0 .15rem; justify-content: space-between; }
    .main-nav a { padding-inline: .35rem; font-size: .84rem; }
    .hero { grid-template-columns: minmax(0, 1fr); padding-block: 2.4rem 1.65rem; gap: 1rem; }
    .hero h1 { font-size: clamp(3rem, 13vw, 4.45rem); }
    .desktop-break { display: none; }
    .hero-copy p { font-size: 1rem; }
    .hero-actions { margin-top: 1.15rem; }
    .product { padding: .35rem; border-radius: var(--radius-lg); }
    .preview-bar { flex-wrap: wrap; gap: .1rem; padding: .05rem .05rem .35rem; }
    .preview-controls { width: 100%; }
    .preview-controls button { flex: 1 1 auto; justify-content: center; gap: .3rem; padding: .45rem .35rem; font-size: .82rem; }
    .view-icon { display: none; }
    .example-label { padding: .1rem .35rem .15rem; font-size: .73rem; }
    .preview-frame { border-radius: var(--radius-md); }
    .preview-frame img { aspect-ratio: 430 / 800; }
    .preview-caption { flex-direction: column; align-items: start; gap: 0; padding: .65rem .45rem 0; }
    .preview-caption a { padding: .35rem 0; }
    .section-heading { flex-direction: column; align-items: start; gap: .65rem; margin-bottom: 1.2rem; }
    .guide-grid { grid-template-columns: minmax(0, 1fr); }
    .guide-group, .guide-group:first-child, .guide-group:last-child { padding: 1.3rem 0; }
    .guide-group + .guide-group { border-left: 0; border-top: 1px solid var(--line); }
    .guide-group > p { min-height: 0; margin-bottom: .5rem; }
    .release-strip { flex-direction: column; align-items: start; gap: 1.25rem; }
    .release-strip .secondary-button { max-width: 100%; }
    .footer-inner { gap: .2rem 1rem; }
    .footer-inner nav { flex-basis: 100%; }
  }

  @media (max-width: 360px) {
    .header-inner { gap: 0; }
    .wordmark { gap: .35rem; }
    .wordmark img { width: 26px; height: 26px; }
    .main-nav a { font-size: .79rem; }
    .hero-actions > a { flex-grow: 1; }
  }
</style>
