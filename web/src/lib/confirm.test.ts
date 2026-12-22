import { fireEvent, screen, waitFor } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { answer } from "../test-confirm";
import { ask } from "./confirm";
import { guardLeave, mayLeave } from "./leave";

const question = {
  title: "Archive it?",
  description: "It can be restored.",
  confirm: "Archive",
};

test("resolves with the answer and returns focus to the opener", async () => {
  const opener = document.body.appendChild(document.createElement("button"));
  opener.focus();
  const yes = ask(question);
  await answer("Archive it?", "Archive");
  expect(await yes).toBe(true);
  expect(document.activeElement).toBe(opener);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  const no = ask(question);
  await fireEvent.keyDown(
    await screen.findByRole("dialog", { name: "Archive it?" }),
    { key: "Escape" },
  );
  expect(await no).toBe(false);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  opener.remove();
});

test("leaving the screen declines the question", async () => {
  const pending = ask(question);
  await screen.findByRole("dialog");
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  expect(await pending).toBe(false);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("a second question is declined, never stacked", async () => {
  const first = ask(question);
  expect(await ask({ ...question, title: "Another?" })).toBe(false);
  await answer("Archive it?", "Archive");
  expect(await first).toBe(true);
});

test("every leave guard must agree, and released guards stay silent", async () => {
  expect(await mayLeave()).toBe(true);
  const allow = guardLeave(async () => true);
  const refuse = guardLeave(async () => false);
  expect(await mayLeave()).toBe(false);
  refuse();
  expect(await mayLeave()).toBe(true);
  allow();
});
