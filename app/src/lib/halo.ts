/** Side of the ring's box in px; keep in step with .pc-halo in board.css. */
export const HALO_SIZE = 120
const EDGE = 8

/**
 * Where to draw the ring: centred on the button, but pulled in from the screen edges so the whole
 * ring is visible. The finger stays inside the ring either way.
 */
export function haloPosition(button: DOMRect, viewport: { width: number; height: number }) {
  const clamp = (v: number, max: number) => Math.min(Math.max(v, EDGE), max - HALO_SIZE - EDGE)
  return {
    left: clamp(button.left + button.width / 2 - HALO_SIZE / 2, viewport.width),
    top: clamp(button.top + button.height / 2 - HALO_SIZE / 2, viewport.height),
  }
}
