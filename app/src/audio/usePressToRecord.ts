import { useRef, useState } from 'react'
import type { RecorderStatus } from './useRecorder'

/** A press shorter than this is a tap: recording keeps going until the next tap. */
export const TAP_MS = 350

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
 * `release` may be called more than once per press (button and window listeners); only the first counts.
 */
export function usePressToRecord(recorder: Recorder) {
  const [latched, setLatched] = useState(false)
  const latchedRef = useRef(false)
  const pressedAt = useRef(0)
  const released = useRef(true)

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
    released.current = false
    pressedAt.current = performance.now()
    void recorder.start()
  }

  const release = () => {
    if (released.current) return
    released.current = true
    if (performance.now() - pressedAt.current < TAP_MS) {
      setLatch(true)
      return
    }
    recorder.stop()
  }

  const cancel = () => {
    released.current = true
    setLatch(false)
    recorder.stop()
  }

  return { latched: latched && recorder.status !== 'idle', press, release, cancel }
}
