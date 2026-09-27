/**
 * When a new version of Vajeha reaches the device, and when it takes over.
 *
 * A reload in the middle of use is the worst thing an update can do: a child mid-sentence on the
 * board, or a parent halfway through recording a card, would lose what they were doing. So:
 *  - the new version downloads quietly in the background and waits;
 *  - it takes over only while the app is out of sight (closed, switched away from, screen locked)
 *    and back on the child's board — never in parent mode, where a photo picker or the camera
 *    also hides the page and a draft may be open;
 *  - when the family comes back, the new version is simply there.
 * The app looks for updates each time it comes back into view and every hour while open, so a
 * tablet that stays on the board all day still gets them.
 */

export const CHECK_EVERY_MS = 60 * 60 * 1000
/** Coming back into view checks at most this often. */
export const MIN_CHECK_GAP_MS = 10 * 60 * 1000

export interface UpdaterEnv {
  readonly now: () => number
  readonly isHidden: () => boolean
  readonly isOnline: () => boolean
  readonly reload: () => void
}

export interface Updater {
  /** The app says whether a reload right now would lose nothing (child board, not in parent mode). */
  setSafe(safe: boolean): void
  /** A new version finished downloading and is waiting. `activate` hands over to it. */
  updateReady(activate: () => Promise<void>): void
  /** The new version took control of this page; the page must reload to run it. */
  needReload(): void
  /** Call on every visibility change. */
  visibilityChanged(): void
  /** The service worker registration, once known; used to look for new versions. */
  registered(check: () => Promise<unknown>): void
  /** Hourly tick while the app is open. */
  tick(): void
}

export function createUpdater(env: UpdaterEnv): Updater {
  let safe = false
  let activate: (() => Promise<void>) | null = null
  let activating = false
  let reloadPending = false
  let check: (() => Promise<unknown>) | null = null
  let lastCheck = Number.NEGATIVE_INFINITY

  const idle = () => safe && env.isHidden()

  const settle = () => {
    if (!idle()) return
    if (reloadPending) {
      reloadPending = false
      env.reload()
      return
    }
    if (activate && !activating) {
      activating = true
      activate().catch((error: unknown) => {
        activating = false
        console.warn('[vajeha] could not switch to the new version', error)
      })
    }
  }

  const lookForUpdate = (force: boolean) => {
    if (!check || !env.isOnline() || env.isHidden()) return
    const t = env.now()
    if (!force && t - lastCheck < MIN_CHECK_GAP_MS) return
    lastCheck = t
    // Offline or a server hiccup: fine, the current version keeps working and we try again later.
    check().catch(() => {})
  }

  return {
    setSafe(value) {
      safe = value
      settle()
    },
    updateReady(fn) {
      activate = fn
      settle()
    },
    needReload() {
      // This page asked for the switch while idle: reload now. Another tab asked: wait for idle here too.
      if (activating && idle()) env.reload()
      else {
        reloadPending = true
        settle()
      }
    },
    visibilityChanged() {
      if (env.isHidden()) settle()
      else lookForUpdate(false)
    },
    registered(fn) {
      check = fn
    },
    tick() {
      lookForUpdate(true)
    },
  }
}
