// Floating panels (menus, pickers): rendered at the end of <body> so no
// scroll container, mask or stacking context can clip them, positioned
// against their trigger, and flipped above it when there is no room below.
import type { Action } from "svelte/action";

export interface FloatingOptions {
  anchor: HTMLElement | null;
  align?: "start" | "end";
  /** Match the trigger's width (field menus) instead of sizing to content. */
  matchWidth?: boolean;
  gap?: number;
  onclose?: () => void;
}

export const floating: Action<HTMLElement, FloatingOptions> = (
  node,
  initial,
) => {
  let opts = initial;
  document.body.appendChild(node);
  node.style.position = "fixed";
  node.style.top = "0px";
  node.style.left = "0px";

  function place() {
    const anchor = opts.anchor;
    if (!anchor || !anchor.isConnected) return;
    const a = anchor.getBoundingClientRect();
    const gap = opts.gap ?? 6;
    const margin = 8;
    // On phones, the software keyboard or pinch zoom may shrink the visual
    // viewport without resizing the layout viewport used by fixed positioning.
    const visual = window.visualViewport;
    const vl = visual?.offsetLeft ?? 0;
    const vt = visual?.offsetTop ?? 0;
    const vw = visual?.width ?? window.innerWidth;
    const vh = visual?.height ?? window.innerHeight;

    const availableWidth = Math.max(0, vw - margin * 2);
    // Measure natural height on every placement; the previous max-height
    // must not bias which side we choose after scrolling or resizing.
    node.style.minWidth = opts.matchWidth
      ? `${Math.min(a.width, availableWidth)}px`
      : "";
    node.style.maxWidth = `${availableWidth}px`;
    // A rem-based CSS minimum can be wider than the phone at 200% text.
    if (!opts.matchWidth) {
      const minimum = Number.parseFloat(getComputedStyle(node).minWidth);
      if (minimum > availableWidth) node.style.minWidth = `${availableWidth}px`;
    }
    node.style.maxHeight = "none";
    const w = node.offsetWidth;
    const h = node.offsetHeight;

    let left = opts.align === "end" ? a.right - w : a.left;
    left = Math.max(vl + margin, Math.min(left, vl + vw - w - margin));

    const below = Math.max(0, vt + vh - a.bottom - gap - margin);
    const above = Math.max(0, a.top - vt - gap - margin);
    const flip = h > below && above > below;
    const availableHeight = Math.max(
      0,
      Math.min(vh - margin * 2, flip ? above : below),
    );
    node.style.maxHeight = `${availableHeight}px`;
    const height = Math.min(h, availableHeight);
    const top = Math.max(
      vt + margin,
      Math.min(
        flip ? a.top - gap - height : a.bottom + gap,
        vt + vh - margin - height,
      ),
    );
    const originX = Math.max(0, Math.min(w, a.left + a.width / 2 - left));
    node.style.transformOrigin = `${Math.round(originX)}px ${flip ? "100%" : "0"}`;
    node.style.left = `${Math.round(left)}px`;
    node.style.top = `${Math.round(top)}px`;
  }

  function onScroll(event: Event) {
    // An option list's own scrolling must not reposition or reset its scroll.
    if (event.target instanceof Node && node.contains(event.target)) return;
    place();
  }

  function onPointerDown(e: PointerEvent) {
    const t = e.target as Node;
    if (node.contains(t) || opts.anchor?.contains(t)) return;
    opts.onclose?.();
  }

  place();
  const raf = requestAnimationFrame(place);
  window.addEventListener("resize", place);
  window.visualViewport?.addEventListener("resize", place);
  window.visualViewport?.addEventListener("scroll", place);
  window.addEventListener("scroll", onScroll, true);
  document.addEventListener("pointerdown", onPointerDown, true);

  return {
    update(next) {
      opts = next;
      place();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
      window.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      node.remove();
    },
  };
};

let counter = 0;
export const uid = (prefix: string) => `${prefix}-${++counter}`;
