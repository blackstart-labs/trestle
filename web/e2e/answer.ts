import { expect, type Page } from "@playwright/test";

/** Answer the shared confirmation dialog, which is always the last one open. */
export async function answer(page: Page, yes: boolean) {
  const dialog = page.locator('body > .scrim [role="dialog"]').last();
  const buttons = dialog.locator(".dialog-actions button");
  await buttons.nth(yes ? 1 : 0).click();
  await expect(dialog).toHaveCount(0);
}
