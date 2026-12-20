import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import DatePicker from "./DatePicker.svelte";

test("page down clamps the day to February instead of skipping into March", async () => {
  render(DatePicker, {
    props: { label: "Due date", value: "2024-01-31", onchange: vi.fn() },
  });
  await fireEvent.click(screen.getByRole("button", { name: /Due date/ }));
  const selected = screen.getByRole("button", { name: /January 31, 2024/ });
  await fireEvent.keyDown(selected, { key: "PageDown" });
  const target = screen.getByRole("button", { name: /February 29, 2024/ });
  expect(target.tabIndex).toBe(0);
  expect(document.activeElement).toBe(target);
  await fireEvent.click(screen.getByRole("button", { name: "Next month" }));
  expect(screen.getByRole("button", { name: /March 29, 2024/ }).tabIndex).toBe(
    0,
  );
});
