// Portaled menus are not in their trigger's DOM tab order. Resume from the
// trigger, and keep focus inside an enclosing modal when there is one.
export function tabbableElements(root: ParentNode): HTMLElement[] {
  return [
    ...root.querySelectorAll<HTMLElement>(
      'a[href], button, input, textarea, select, [tabindex], [contenteditable="true"]',
    ),
  ].filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(":disabled, input[type=hidden]") &&
      !element.closest("[inert], [hidden]") &&
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility === "visible",
  );
}

export function resumeTab(event: KeyboardEvent, anchor: HTMLElement | null) {
  if (!anchor) return;
  anchor.focus();
  const modal = anchor.closest<HTMLElement>('[aria-modal="true"]');
  if (!modal) return; // Let the browser continue from the focused trigger.
  const items = tabbableElements(modal);
  const index = items.indexOf(anchor);
  if (index < 0 || !items.length) return;
  event.preventDefault();
  items[
    (index + (event.shiftKey ? -1 : 1) + items.length) % items.length
  ]?.focus();
}

export function trapTab(event: KeyboardEvent, container: HTMLElement) {
  if (event.key !== "Tab") return;
  const items = tabbableElements(container);
  const index = items.indexOf(document.activeElement as HTMLElement);
  if (
    index < 0 ||
    (event.shiftKey ? index === 0 : index === items.length - 1)
  ) {
    event.preventDefault();
    (items[event.shiftKey ? items.length - 1 : 0] ?? container).focus();
  }
}
