// Screens with drafts can veto a change of view. The answer may need a
// dialog, so each guard hands back a promise instead of cancelling the event.
const EVENT = "trestle:before-navigate";

type Guard = () => Promise<boolean>;

/** Ask every mounted guard. True when nothing objects. */
export async function mayLeave(): Promise<boolean> {
  const answers: Promise<boolean>[] = [];
  window.dispatchEvent(new CustomEvent(EVENT, { detail: answers }));
  return (await Promise.all(answers)).every(Boolean);
}

/** Register a guard; returns the function that removes it. */
export function guardLeave(guard: Guard): () => void {
  const listener = (e: Event) =>
    (e as CustomEvent<Promise<boolean>[]>).detail.push(guard());
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
