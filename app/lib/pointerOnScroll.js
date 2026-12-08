// Custom cursors are shown on mouseenter/mousemove. When the page scrolls
// under a mouse that isn't moving (a wheel mouse on Windows), those events
// may never arrive. Wheel events do carry the pointer position, so remember
// it and re-check what is under the pointer after every scroll.

let pointer = null; // last known viewport position of a mouse pointer

function track(e) {
  // A finger scrolling a touch screen is not a cursor.
  pointer = e.pointerType === "touch" ? null : { x: e.clientX, y: e.clientY };
}

if (typeof window !== "undefined") {
  ["pointermove", "pointerdown", "pointerover", "wheel"].forEach((type) =>
    window.addEventListener(type, track, { capture: true, passive: true })
  );
}

export function getPointer() {
  return pointer;
}

// The browser may keep drawing the old OS cursor until the mouse moves: the
// arrow stays on top of a custom cursor, or stays invisible after leaving a
// `cursor: none` area. Changing the cursor style of the element under the
// pointer for a moment makes the browser redraw it.
let refreshTimer = null;

export function refreshCursorSoon() {
  clearTimeout(refreshTimer);
  // Wait for scrolling to settle; cursor updates are held back during it.
  refreshTimer = setTimeout(() => {
    if (!pointer) return;
    const el = document.elementFromPoint(pointer.x, pointer.y);
    if (!el) return;
    const value = el.style.getPropertyValue("cursor");
    const priority = el.style.getPropertyPriority("cursor");
    const current = getComputedStyle(el).cursor;
    el.style.setProperty(
      "cursor",
      current === "default" ? "auto" : "default",
      "important"
    );
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (value) el.style.setProperty("cursor", value, priority);
        else el.style.removeProperty("cursor");
      })
    );
  }, 150);
}

// Calls onChange(inside, position) after a scroll/wheel, where `inside` says
// whether the resting pointer is now over `area` (and not over an element
// matching `ignore`, or covered by something else such as the header).
// Returns a cleanup function.
export function watchPointerOnScroll(area, onChange, { ignore } = {}) {
  let frame = null;

  const check = () => {
    frame = null;
    if (!pointer) return;
    const hit = document.elementFromPoint(pointer.x, pointer.y);
    const inside =
      !!hit && area.contains(hit) && !(ignore && hit.closest(ignore));
    onChange(inside, pointer);
  };

  const schedule = () => {
    if (frame === null) frame = requestAnimationFrame(check);
    refreshCursorSoon();
  };

  window.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("wheel", schedule, { passive: true });

  return () => {
    window.removeEventListener("scroll", schedule, { capture: true });
    window.removeEventListener("wheel", schedule);
    if (frame !== null) cancelAnimationFrame(frame);
  };
}
