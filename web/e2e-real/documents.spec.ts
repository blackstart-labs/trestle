import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("real documents: hierarchy, backlinks, conflicts, revisions, archive and export", async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(5000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#signin");
  await page.getByLabel("Username", { exact: true }).fill("boardtester");
  await page
    .getByLabel("Password", { exact: true })
    .fill("board-browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Documents", exact: true }).click();
  await page.getByRole("button", { name: "New document", exact: true }).click();
  const title = `Architecture ${Date.now()}`;
  await page.getByLabel("Title", { exact: true }).fill(title);
  const markdown =
    "# Architecture\n\n- [ ] Review\n\n| Decision | Owner |\n| --- | --- |\n| Portable Markdown | Team |\n\n<script>alert('unsafe')</script>\n";
  await page.getByLabel("Document content", { exact: true }).fill(markdown);
  const creation = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().endsWith("/documents"),
  );
  await page
    .getByRole("button", { name: "Save document", exact: true })
    .click();
  const parent = await (await creation).json();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: `Add sub-note under ${title}`, exact: true })
    .click();
  await page.getByLabel("Title", { exact: true }).fill("Implementation notes");
  await page
    .getByLabel("Document content", { exact: true })
    .fill(`[[${parent.id}|Architecture]]\n\nChild body`);
  await page
    .getByRole("button", { name: "Save document", exact: true })
    .click();
  await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("button", { name: title, exact: true })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
  await expect(
    page
      .getByRole("button", { name: "Implementation notes", exact: true })
      .first(),
  ).toBeVisible();
  const cookies = await context.cookies();
  const csrf = cookies.find((c) => c.name === "trestle-csrf")!.value;
  const path = `/api/v1/workspaces/${parent.workspace_id}/documents/${parent.id}`;
  const response = await context.request.put(path, {
    headers: { "X-CSRF-Token": csrf },
    data: { ...parent, title: "Remote edit" },
  });
  expect(response.status()).toBe(200);
  await page.getByLabel("Title", { exact: true }).fill("Local draft");
  await page
    .getByRole("button", { name: "Save document", exact: true })
    .click();
  await expect(page.getByText(/This document changed/)).toBeVisible();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Local draft",
  );
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Local draft",
  );
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Reload saved page", exact: true })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Remote edit",
  );
  await page
    .getByRole("button", { name: "Revision history", exact: true })
    .click();
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Load revision 1", exact: true })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
  await page
    .getByRole("button", { name: "Save document", exact: true })
    .click();
  await expect(page.getByText("v3", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export Markdown", exact: true })
    .click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  expect(Buffer.concat(chunks).toString()).toBe(markdown);
  const skipLink = page.getByRole("link", { name: "Skip to content" });
  const currentURL = page.url();
  await skipLink.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  expect(page.url()).toBe(currentURL);
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
  // Both themes and core breakpoints, plus 320px enlarged text.
  for (const theme of ["dark", "light"]) {
    await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
      document.documentElement.style.colorScheme = t;
    }, theme);
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      // The skip-link heuristic misidentifies offscreen hash-route links in
      // the horizontal navigation as skip links. Check the real skip link
      // separately while retaining every other axe rule on the entire page.
      const results = await new AxeBuilder({ page })
        .disableRules(["skip-link"])
        .analyze();
      expect(results.violations).toEqual([]);
      const skip = await new AxeBuilder({ page })
        .include(".skip-link")
        .withRules(["skip-link"])
        .analyze();
      expect(skip.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`documents-${theme}-${width}.png`),
        fullPage: true,
      });
    }
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  await page
    .getByRole("button", { name: "Archive document", exact: true })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toBeDisabled();
  await page.reload();
  await page.getByRole("link", { name: "Documents", exact: true }).click();
  await page
    .getByRole("button", { name: "Document state", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Archived documents", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Note tree" })
    .getByRole("button", { name: new RegExp(`^${title}(?: \\d+)?$`) })
    .click();
  await page
    .getByRole("button", { name: "Restore document", exact: true })
    .click();
  await expect(page.getByLabel("Title", { exact: true })).toBeEnabled();
  await page.reload();
  await page.getByRole("link", { name: "Documents", exact: true }).click();
  await page.getByLabel("Filter documents by title or tag").fill(title);
  await page
    .getByRole("navigation", { name: "Note tree" })
    .getByRole("button", { name: new RegExp(`^${title}(?: \\d+)?$`) })
    .click();
  await expect(
    page.getByLabel("Document content", { exact: true }),
  ).toHaveValue(markdown);
});
