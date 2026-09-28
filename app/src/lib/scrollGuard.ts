/** A touch this soon after any scrolling is taken as "stop the scroll", not as a press. */
export const SCROLL_QUIET_MS = 300

let lastScrollAt = Number.NEGATIVE_INFINITY

if (typeof document !== 'undefined') {
  // Capture phase: scroll events don't bubble, and the editor scrolls inside its own container.
  document.addEventListener('scroll', () => (lastScrollAt = performance.now()), { capture: true, passive: true })
}

export function scrolledRecently(now = performance.now()) {
  return now - lastScrollAt < SCROLL_QUIET_MS
}
