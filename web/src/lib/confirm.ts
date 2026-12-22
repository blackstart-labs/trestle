import { mount, tick, unmount } from "svelte";
import ConfirmDialog from "../ui/ConfirmDialog.svelte";

export interface Question {
  title: string;
  description?: string;
  /** The button that goes ahead. Name the action: "Archive project". */
  confirm: string;
  /** Something is lost for good. */
  danger?: boolean;
}

let asking = false;

/** The product's own confirmation. Resolves false on Cancel, Escape or scrim. */
export async function ask(question: Question): Promise<boolean> {
  // One question at a time: a second request never stacks or answers the first.
  if (asking) return false;
  asking = true;
  // Let a closing menu or palette hand focus back before the dialog takes it.
  await tick();
  const opener = document.activeElement as HTMLElement | null;
  return new Promise((resolve) => {
    // Per dialog: one still fading out must not answer the next question.
    let answered = false;
    const onanswer = (yes: boolean) => {
      if (answered) return;
      answered = true;
      asking = false;
      window.removeEventListener("hashchange", decline);
      // Before resolving, so the caller can move focus somewhere better.
      opener?.focus?.();
      void unmount(dialog, { outro: true });
      resolve(yes);
    };
    // Browser Back leaves the screen the question was about.
    const decline = () => onanswer(false);
    window.addEventListener("hashchange", decline);
    const dialog = mount(ConfirmDialog, {
      target: document.body,
      props: { ...question, onanswer },
    });
  });
}

export const askDiscardTimer = () =>
  ask({
    title: "Discard this timer?",
    description: "Its unlogged time will be lost.",
    confirm: "Discard timer",
    danger: true,
  });

export const askArchive = (noun: string, archived: boolean) =>
  ask(
    archived
      ? {
          title: `Restore this ${noun}?`,
          description: "Workspace members will be able to edit it again.",
          confirm: `Restore ${noun}`,
        }
      : {
          title: `Archive this ${noun}?`,
          description: "It remains readable and can be restored.",
          confirm: `Archive ${noun}`,
        },
  );

export const askDiscard = (description: string) =>
  ask({
    title: "Discard unsaved changes?",
    description,
    confirm: "Discard changes",
    danger: true,
  });
