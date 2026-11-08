/**
 * A finger that lands on a card is either a tap or the start of a scroll, and nothing tells them apart
 * at that instant. A touch therefore waits a moment before the card speaks, and is dropped if the
 * finger slides, the page scrolls or the browser takes the touch over for scrolling.
 * A mouse or pen press is not a scroll, so it speaks at once (callers skip this for them).
 */

/** How long a touch must stay put before the card speaks (short enough to still feel like a button). */
export const PRESS_HOLD_MS = 90
/** How far a finger may drift and still be a press, in CSS pixels. */
export const PRESS_SLOP_PX = 10

export type PressEnd = 'spoke' | 'lifted' | 'scrolled'

export interface PendingPress {
  /** Drop it without speaking and without a verdict (another finger or press took over). */
  readonly abandon: () => void
}

interface PendingPressOptions {
  readonly pointerId: number
  readonly x: number
  readonly y: number
  /** The finger stayed put: speak now. */
  readonly onHold: () => void
  /** It ended without speaking. 'lifted' = a clean tap (its click should speak); 'scrolled' = a scroll or slide (nothing should). */
  readonly onEnd: (end: Exclude<PressEnd, 'spoke'>) => void
}

export function startPendingPress({ pointerId, x, y, onHold, onEnd }: PendingPressOptions): PendingPress {
  let done = false

  const finish = (end: PressEnd | null) => {
    if (done) return
    done = true
    window.clearTimeout(timer)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    document.removeEventListener('scroll', cancel, true)
    if (end && end !== 'spoke') onEnd(end)
  }

  const move = (e: PointerEvent) => {
    if (e.pointerId === pointerId && Math.hypot(e.clientX - x, e.clientY - y) > PRESS_SLOP_PX) finish('scrolled')
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId === pointerId) finish('lifted')
  }
  const cancel = () => finish('scrolled')

  const timer = window.setTimeout(() => {
    if (done) return
    finish('spoke')
    onHold()
  }, PRESS_HOLD_MS)

  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  // Capture: scroll events don't bubble, and the board scrolls inside its own container.
  document.addEventListener('scroll', cancel, { capture: true, passive: true })

  return { abandon: () => finish(null) }
}
