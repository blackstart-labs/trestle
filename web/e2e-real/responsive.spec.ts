import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.use({ hasTouch: true });

const sizes = [
  { width: 320, height: 640, zoom: 100 },
  { width: 360, height: 800, zoom: 100 },
  { width: 390, height: 844, zoom: 100 },
  { width: 430, height: 932, zoom: 100 },
  { width: 844, height: 390, zoom: 100 },
  { width: 768, height: 1024, zoom: 100 },
  { width: 1440, height: 900, zoom: 100 },
  { width: 320, height: 640, zoom: 200 },
];

async function checkReflow(page: Page, name: string) {
  for (const theme of ["light", "dark"]) {
    await page.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.colorScheme = theme;
    }, theme);
    for (const size of sizes) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.evaluate(async (zoom) => {
        document.documentElement.style.fontSize = zoom + "%";
        await document.fonts.ready;
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      }, size.zoom);
      const result = await page.evaluate(() => {
        const root = document.documentElement;
        return {
          width: root.clientWidth,
          scrollWidth: root.scrollWidth,
          overflow: [...document.querySelectorAll("main *")]
            .filter((element) => {
              const rect = element.getBoundingClientRect();
              return rect.width && rect.right > root.clientWidth + 1;
            })
            .slice(0, 15)
            .map((element) => ({
              tag: element.tagName,
              class: element.getAttribute("class"),
              right: Math.round(element.getBoundingClientRect().right),
            })),
        };
      });
      expect
        .soft(
          result.scrollWidth,
          `${name}: ${theme} ${size.width}×${size.height} at ${size.zoom}%: ${JSON.stringify(result.overflow)}`,
        )
        .toBeLessThanOrEqual(result.width + 1);
    }
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await page.setViewportSize({ width: 390, height: 844 });
  const selected = page.locator(
    'nav[aria-label="Application"] a[aria-current="page"]',
  );
  if (await selected.count())
    await expect
      .poll(
        async () =>
          selected.evaluate((link) => {
            const strip = link.closest(".sidebar")!.getBoundingClientRect();
            const r = link.getBoundingClientRect();
            return r.left >= strip.left - 1 && r.right <= strip.right + 1;
          }),
        { message: `${name}: selected tab is visible on the phone` },
      )
      .toBe(true);
}

test("populated workspace screens reflow on phones, landscape, tablet and desktop", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#signin");
  await page.getByLabel("Username", { exact: true }).fill("boardtester");
  await page
    .getByLabel("Password", { exact: true })
    .fill("board-browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  const csrf = (await context.cookies()).find(
    (cookie) => cookie.name === "trestle-csrf",
  )!.value;
  const headers = { "X-CSRF-Token": csrf };
  const ws = (await (await context.request.get("/api/v1/workspaces")).json())
    .workspaces[0];
  const base = `/api/v1/workspaces/${ws.id}`;
  const suffix = String(Date.now()).slice(-7);
  const long =
    "Release readiness and accessibility across our international teams";
  const post = async (path: string, data: object) => {
    const response = await context.request.post(base + path, { headers, data });
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  };
  const project = await post("/projects", {
    name: long + " " + suffix,
    slug: "responsive-" + suffix,
    key: "R" + suffix,
  });
  const task = await post(`/projects/${project.id}/tasks`, {
    title: long + " with long details",
    description: "A long unbroken reference: " + "abcdefghijklmn".repeat(14),
    priority: "high",
    // Deliberately overdue in every time zone to exercise the warning badge.
    due_date: new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10),
  });
  await post(`/projects/${project.id}/tasks/${task.id}/time-logs`, {
    hours: 1.5,
    logged_date: new Date().toISOString().slice(0, 10),
    description: long,
  });
  const plan = await post("/planning", {
    title: long + " " + suffix,
    kind: "goal",
    status: "planned",
    target: 100,
    actual: 0,
    creation_key: randomUUID(),
  });
  const route = async (label: string) => {
    await page
      .getByRole("navigation", { name: "Application" })
      .getByRole("link", { name: label, exact: true })
      .click();
    await page.waitForTimeout(180);
  };
  const scan = async (name: string) => {
    await checkReflow(page, name);
    await page.screenshot({
      path: testInfo.outputPath(name + "-phone.png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  await page.reload();
  await route("Dashboard");
  await expect(page.locator("#dashboard-heading")).toBeVisible();
  await expect(
    page.getByText(project.name, { exact: true }).first(),
  ).toBeVisible();
  await scan("dashboard");
  await route("Projects");
  await expect(page.getByText(project.name, { exact: true })).toBeVisible();
  await scan("projects");
  await route("Members");
  await expect(page.getByRole("heading", { name: /Members of/ })).toBeVisible();
  await scan("members");
  await route("Planning");
  await expect(
    page.getByRole("heading", { name: plan.title, exact: true }),
  ).toBeVisible();
  await scan("planning-list");
  await page
    .getByRole("article")
    .filter({
      has: page.getByRole("heading", { name: plan.title, exact: true }),
    })
    .getByRole("button", { name: "Open plan" })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    plan.title,
  );
  await scan("planning-editor");
  await route("Time reports");
  await expect(page.getByText("Total hours", { exact: true })).toBeVisible();
  await scan("time-report");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await page.getByRole("button", { name: /^From date:/ }).click();
  const calendar = page.getByRole("dialog", { name: "From date" });
  await expect(calendar).toBeVisible();
  const box = await calendar.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(321);
  expect(
    await calendar.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Report project" }).click();
  const list = page.getByRole("listbox", { name: "Report project" });
  await expect(list).toBeVisible();
  const listBox = await list.boundingBox();
  expect(listBox!.x).toBeGreaterThanOrEqual(0);
  expect(listBox!.x + listBox!.width).toBeLessThanOrEqual(321);
  expect(
    await list.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await page.setViewportSize({ width: 390, height: 844 });
  await route("Documents");
  await page.getByRole("button", { name: "New document", exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill(long + " " + suffix);
  await page
    .getByLabel("Document content", { exact: true })
    .fill("# Long document\n\n" + "abcdefghij".repeat(20));
  await page
    .getByRole("button", { name: "Save document", exact: true })
    .click();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
  await scan("document-editor");
  await page.getByRole("button", { name: "Knowledge graph" }).click();
  await scan("knowledge-graph");
  await route("Diagrams");
  await scan("diagram-list");
  await route("Whiteboards");
  await scan("whiteboard-list");
  await page.goto(`/#task/${ws.id}/${project.id}/${task.id}`);
  await expect(page.getByRole("dialog")).toBeVisible();
  await scan("task-details");
  await page.getByRole("button", { name: "Close task details" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await scan("task-list");
  await page.getByRole("button", { name: "Board", exact: true }).click();
  await scan("task-board");
  await page.getByRole("button", { name: "New task", exact: false }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await scan("task-create");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const section of [
    "settings",
    "profile",
    "workspace",
    "integration",
    "domains",
  ]) {
    await page.goto("/#" + section);
    await expect(
      page.getByRole("heading", { name: "Settings", exact: true }),
    ).toBeVisible();
    await scan(section);
  }
});
