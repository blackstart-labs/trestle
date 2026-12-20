import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import Select from "./Select.svelte";

test("an empty list has no phantom active option and cannot select", async () => {
  const onchange = vi.fn();
  render(Select, {
    props: { label: "Status", value: "", options: [], onchange },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Status" }));
  const menu = screen.getByRole("listbox");
  expect(menu.getAttribute("aria-activedescendant")).toBeNull();
  expect(screen.getByText("No options available")).toBeTruthy();
  await fireEvent.keyDown(menu, { key: "ArrowDown" });
  await fireEvent.keyDown(menu, { key: "Enter" });
  expect(onchange).not.toHaveBeenCalled();
});

test("skips disabled options and restores the trigger on Escape", async () => {
  const onchange = vi.fn();
  render(Select, {
    props: {
      label: "Status",
      value: "a",
      options: [
        { value: "a", label: "Unavailable", disabled: true },
        { value: "b", label: "Ready" },
      ],
      onchange,
    },
  });
  const trigger = screen.getByRole("button", { name: "Status" });
  await fireEvent.click(trigger);
  const menu = screen.getByRole("listbox");
  expect(menu.getAttribute("aria-activedescendant")).toBe(
    screen.getByRole("option", { name: "Ready" }).id,
  );
  await fireEvent.keyDown(menu, { key: "Escape" });
  expect(document.activeElement).toBe(trigger);
});
