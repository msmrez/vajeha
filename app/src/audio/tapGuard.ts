/**
 * Decides whether a tap on the child's board should speak. Repeated tapping is often real
 * communication, so nothing is ever locked; the guard only removes noise:
 *  - a card that is still speaking plays to the end instead of restarting ("Wa-Wa-Water"),
 *  - taps closer together than a double-tap (bouncing finger, palm) count once,
 *  - when several fingers touch at once, at most one card speaks until every finger lifts
 *    (browsers usually send no tap at all for a palm; this covers the ones that do),
 *  - optionally, the parent can make the same card wait before it plays again.
 * An ignored tap is simply quiet: no sound, no error, no locked look.
 */

export const DOUBLE_TAP_MS = 300

interface TapGuardOptions {
  readonly now?: () => number
}

export interface TapGuard {
  /** Should this tap speak? `repeatWaitMs` is the parent's "wait before the same card plays again". */
  readonly accept: (cardId: string, repeatWaitMs: number) => boolean
  /** Feed the voice player's "who is speaking" updates in here. */
  readonly playingChanged: (cardId: string | null) => void
  readonly fingerDown: (pointerId: number) => void
  readonly fingerUp: (pointerId: number) => void
  /** Forget every finger, e.g. when the app is hidden mid-touch and their lifts never arrive. */
  readonly releaseFingers: () => void
}

export function createTapGuard({ now = () => performance.now() }: TapGuardOptions = {}): TapGuard {
  let lastAcceptedAt = Number.NEGATIVE_INFINITY
  let speaking: string | null = null
  const stoppedAt = new Map<string, number>()
  const fingers = new Set<number>()
  // A gesture runs from the first finger down until every finger is up again.
  let gestureMaxFingers = 0
  let gestureSpoke = false

  const isRepeatTooSoon = (cardId: string, repeatWaitMs: number, t: number) => {
    if (repeatWaitMs <= 0) return false
    const stopped = stoppedAt.get(cardId)
    return stopped !== undefined && t - stopped < repeatWaitMs
  }

  return {
    accept(cardId, repeatWaitMs) {
      const t = now()
      if (speaking === cardId) return false
      if (t - lastAcceptedAt < DOUBLE_TAP_MS) return false
      if (gestureMaxFingers > 1 && gestureSpoke) return false
      if (isRepeatTooSoon(cardId, repeatWaitMs, t)) return false
      lastAcceptedAt = t
      gestureSpoke = true
      return true
    },
    playingChanged(cardId) {
      if (speaking && speaking !== cardId) stoppedAt.set(speaking, now())
      speaking = cardId
    },
    fingerDown(pointerId) {
      if (fingers.size === 0) {
        gestureMaxFingers = 0
        gestureSpoke = false
      }
      fingers.add(pointerId)
      gestureMaxFingers = Math.max(gestureMaxFingers, fingers.size)
    },
    fingerUp(pointerId) {
      fingers.delete(pointerId)
    },
    releaseFingers() {
      fingers.clear()
    },
  }
}
