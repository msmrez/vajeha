import { useEffect, useRef, useState } from 'react'
import { scrolledRecently } from '../lib/scrollGuard'
import type { RecorderStatus } from './useRecorder'

/** A press shorter than this is a tap: recording keeps going until the next tap. */
export const TAP_MS = 350
/** The microphone opens only after the finger has rested this long, so a scroll that starts on the button records nothing. */
export const PRESS_DELAY_MS = 150

interface Recorder {
  readonly status: RecorderStatus
  start(): Promise<void>
  stop(): void
}

/**
 * Two ways to record with one button:
 *  - hold: press, speak, release (the default, and what the label says);
 *  - tap: a quick tap starts recording, the next tap stops it — for a parent who finds holding hard
 *    (or is holding the child). Recording still stops by itself at the 30-second limit.
 * A press is ignored right after the page scrolled (that touch was stopping the scroll), and the
 * microphone waits PRESS_DELAY_MS so a scroll starting on the button cancels it first.
 * `release` may be called more than once per press (button and window listeners); only the first counts.
 */
export function usePressToRecord(recorder: Recorder) {
  const [latched, setLatched] = useState(false)
  const latchedRef = useRef(false)
  const pressedAt = useRef(0)
  const released = useRef(true)
  const pending = useRef<number | null>(null)

  const clearPending = () => {
    if (pending.current === null) return false
    window.clearTimeout(pending.current)
    pending.current = null
    return true
  }

  useEffect(() => () => void clearPending(), [])

  const setLatch = (value: boolean) => {
    latchedRef.current = value
    setLatched(value)
  }

  // A take that ended without a second tap (time limit, error, microphone refused) leaves tap mode.
  const recordingByTap = () => latchedRef.current && recorder.status !== 'idle'

  const press = () => {
    if (recordingByTap()) {
      // Second tap: stop. Its own release must not start anything.
      setLatch(false)
      released.current = true
      recorder.stop()
      return
    }
    setLatch(false) // clear a tap take that ended on its own
    if (scrolledRecently()) return
    clearPending()
    released.current = false
    pressedAt.current = performance.now()
    pending.current = window.setTimeout(() => {
      pending.current = null
      void recorder.start()
    }, PRESS_DELAY_MS)
  }

  const release = () => {
    if (released.current) return
    released.current = true
    // Lifted before the microphone opened: a quick tap, so start now in tap mode.
    if (clearPending()) void recorder.start()
    if (performance.now() - pressedAt.current < TAP_MS) {
      setLatch(true)
      return
    }
    recorder.stop()
  }

  const cancel = () => {
    clearPending()
    released.current = true
    setLatch(false)
    recorder.stop()
  }

  return { latched: latched && recorder.status !== 'idle', press, release, cancel }
}
