import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const sections = [
  ["release-notes", "What's new in v0.4.0"],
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

test("product-led home: real previews, links, search and accessible reflow", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Keep work.*in view/s,
  );
  const preview = page.locator(".preview-frame img");
  const choices = [
    ["Board", "board"],
    ["Task list", "list"],
    ["Dashboard", "dashboard"],
  ] as const;
  for (const theme of ["dark", "light"]) {
    if ((await page.locator(".docs-app").getAttribute("data-theme")) !== theme)
      await page.getByRole("button", { name: "Toggle theme" }).click();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [name, id] of choices) {
        await page.getByRole("button", { name, exact: true }).click();
        await expect(
          page.getByRole("button", { name, exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
        await expect
          .poll(() =>
            preview.evaluate(
              (img: HTMLImageElement, suffix: string) =>
                img.complete &&
                img.naturalWidth > 0 &&
                img.currentSrc.endsWith(suffix),
              `/${id}-${theme}${width <= 640 ? "-mobile" : ""}.webp`,
            ),
          )
          .toBe(true);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          `${theme} ${width}px ${name}`,
        ).toBeLessThanOrEqual(width + 1);
      }
      if (width === 390 || width === 1440) {
        const result = await new AxeBuilder({ page }).analyze();
        expect(result.violations, `${theme} ${width}px accessibility`).toEqual(
          [],
        );
      }
    }
    await page.setViewportSize({ width: 320, height: 640 });
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(321);
    await page.evaluate(() => (document.documentElement.style.fontSize = ""));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.getByRole("button", { name: "Search documentation" }).click();
  const input = page.getByRole("textbox", { name: "Search documentation" });
  await expect(input).toBeFocused();
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(
    page.getByRole("button", { name: "Search documentation" }),
  ).toBeFocused();
  await page.keyboard.press("Control+k");
  await input.fill("Termux");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Native Hosting & Android/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Native Hosting & Android" }),
  ).toBeVisible();
  await page.goto("/");
  await expect(page.locator(".docs-app")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await page.getByRole("link", { name: "Install Trestle" }).click();
  await expect(
    page.getByRole("heading", { name: "Installation & Self-Hosting" }),
  ).toBeVisible();
});

test("guide screenshots and access guidance match the product", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [section, screenshot] of [
    ["getting-started", "dashboard"],
    ["project-dashboard", "board"],
    ["list-and-board", "list"],
  ] as const) {
    await page.goto("/#" + section);
    const image = page.locator(".app-screenshot-preview").first();
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        image.evaluate(
          (img: HTMLImageElement, file: string) =>
            img.complete &&
            img.naturalWidth > 0 &&
            img.currentSrc.endsWith(file),
          screenshot + "-dark-mobile.webp",
        ),
      )
      .toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(391);
  }
  await page.goto("/#members-roles");
  await expect(
    page.getByText(
      "Invitation links and email invitations are not implemented.",
      { exact: false },
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      "View accessible content and post comments, but cannot edit tasks.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Access scope" }),
  ).toBeVisible();
  await expect(
    page.getByText("Whole workspace:", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Specific projects:", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Newly created projects are not shared automatically.", {
      exact: false,
    }),
  ).toBeVisible();
});
