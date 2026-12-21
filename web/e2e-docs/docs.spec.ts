import { expect, test } from "@playwright/test";

const sections = [
  ["release-notes", "What's new in v0.3.0"],
  ["self-hosting", "Installation & Self-Hosting"],
  ["native-hosting", "Native Hosting & Android"],
  ["integrations", "Chat Integrations & Security"],
  ["backups", "Backup, Export & Recovery"],
] as const;

test("release documentation renders, links, searches and reflows", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  for (const [id, title] of sections) {
    await page.goto("/#" + id);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    for (const theme of ["dark", "light"]) {
      if (
        (await page.locator(".docs-app").getAttribute("data-theme")) !== theme
      )
        await page.getByRole("button", { name: "Toggle theme" }).click();
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate(() => document.fonts.ready);
        expect
          .soft(
            await page.evaluate(() => document.documentElement.scrollWidth),
            `${id} ${theme} ${width}px`,
          )
          .toBeLessThanOrEqual(width + 1);
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Toggle menu" }).click();
  await page
    .locator(".sidebar")
    .getByRole("button", { name: "Native Hosting & Android" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Native Hosting & Android" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Search documentation", exact: true })
    .click();
  const input = page.getByRole("textbox", { name: "Search documentation" });
  await expect(input).toBeFocused();
  await input.fill("pg_restore");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Backup, Export & Recovery/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Backup, Export & Recovery" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Copy code" }).first().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("./run-native.sh backup");
  await page.goto("/#release-notes");
  await page.getByRole("link", { name: /Upgrade & install/ }).click();
  await expect(
    page.getByRole("heading", { name: "Installation & Self-Hosting" }),
  ).toBeVisible();
});
