import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isAppleWebKit, isIos, setAudioSession } from './session'

export type RecorderStatus = 'idle' | 'starting' | 'recording'
/**
 * What went wrong, in words a parent can act on:
 *  blocked – permission denied · busy – the mic is in use (a call) · openInSafari – an app's built-in
 *  browser that cannot record · unavailable – no recording at all · ready – the permission prompt
 *  interrupted the first hold · tooShort – released too quickly.
 */
export type RecorderError = 'blocked' | 'busy' | 'openInSafari' | 'unavailable' | 'ready' | 'tooShort' | null

export interface Recording {
  readonly blob: Blob
  readonly duration: number
}

const MIN_SECONDS = 0.5
const MAX_SECONDS = 30
/** A getUserMedia call slower than this almost certainly showed the "Allow microphone?" prompt. */
const PROMPT_MS = 400

/**
 * Apple records and plays MP4/AAC natively; its WebM support is recent and unreliable to play back.
 * Other browsers prefer WebM/Opus. Either way MP4 recordings play on every device a backup may move to.
 */
export function mimeCandidates(apple: boolean): string[] {
  return apple
    ? ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
    : ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']
}

function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return undefined
  return mimeCandidates(isAppleWebKit()).find((m) => MediaRecorder.isTypeSupported(m))
}

export function isRecordingSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

type MicPermission = PermissionState | 'unknown'

/** The microphone permission before asking, where the browser can tell (Safari 16+, Chrome, Firefox). */
function micPermission(): Promise<MicPermission> {
  try {
    const query = navigator.permissions?.query({ name: 'microphone' as PermissionName })
    return query ? query.then((s) => s.state, () => 'unknown') : Promise.resolve('unknown')
  } catch {
    return Promise.resolve('unknown')
  }
}

/**
 * Released before the microphone opened: was that the "Allow microphone?" prompt taking the touch
 * (say the mic is ready now, hold again), or just a quick release (say keep holding)?
 */
export function releasedEarlyError(before: MicPermission, waitedMs: number): 'ready' | 'tooShort' {
  if (before === 'prompt') return 'ready'
  if (before === 'granted' || before === 'denied') return 'tooShort'
  return waitedMs >= PROMPT_MS ? 'ready' : 'tooShort'
}

/** Turns a getUserMedia failure into something a parent can act on. */
export function micErrorOf(err: unknown): Exclude<RecorderError, null> {
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'blocked'
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy'
  return 'unavailable'
}

function newRecorder(stream: MediaStream): MediaRecorder {
  const mime = pickMime()
  if (mime) {
    try {
      return new MediaRecorder(stream, { mimeType: mime })
    } catch {
      // Claimed support but refused the type: let the browser choose.
    }
  }
  return new MediaRecorder(stream)
}

/**
 * Hold-to-record: `start()` on press, `stop()` on release.
 * On Apple devices the microphone is released after every take: while it stays open, iOS routes all
 * sound to the earpiece at call volume, so "Play" would sound broken. Elsewhere it stays open while
 * the editor is visible so the next take starts instantly.
 */
export function useRecorder(onRecorded: (recording: Recording) => void) {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<RecorderError>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const startedAtRef = useRef(0)
  const wantStopRef = useRef(false)
  const startingRef = useRef(false)
  const unmountedRef = useRef(false)
  const timerRef = useRef<number | null>(null)
  const onRecordedRef = useRef(onRecorded)
  useLayoutEffect(() => {
    onRecordedRef.current = onRecorded
  }, [onRecorded])

  const clearTimer = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
    timerRef.current = null
  }

  const releaseMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setAudioSession('playback')
  }, [])

  const afterTake = useCallback(() => {
    if (isAppleWebKit()) releaseMic()
  }, [releaseMic])

  const stop = useCallback(() => {
    wantStopRef.current = true
    const recorder = recorderRef.current
    if (recorder && recorder.state === 'recording') {
      try {
        recorder.stop()
      } catch (err) {
        console.warn('[vajeha] could not stop recording', err)
      }
    }
  }, [])

  const start = useCallback(async () => {
    // Guard with a ref: a second press while the mic permission prompt is open must not open a second stream.
    if (recorderRef.current || startingRef.current) {
      wantStopRef.current = false
      return
    }
    if (!isRecordingSupported()) {
      // iOS in-app browsers (WhatsApp, Instagram…) often have no microphone access at all.
      setError(isAppleWebKit() && isIos() ? 'openInSafari' : 'unavailable')
      return
    }
    setError(null)
    wantStopRef.current = false
    setStatus('starting')
    startingRef.current = true
    const askedAt = performance.now()
    const permissionBefore = micPermission()
    try {
      if (!streamRef.current || streamRef.current.getAudioTracks().every((t) => t.readyState === 'ended')) {
        setAudioSession('play-and-record')
        streamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
      }
    } catch (err) {
      console.warn('[vajeha] microphone unavailable', err)
      setAudioSession('playback')
      setStatus('idle')
      setError(micErrorOf(err))
      return
    } finally {
      startingRef.current = false
    }
    // The editor closed while the permission prompt was open: release the mic.
    if (unmountedRef.current) {
      releaseMic()
      return
    }
    // Released before the microphone opened. If that was the permission prompt taking the touch,
    // say so, so the parent knows to hold again (otherwise it looks like nothing happened).
    if (wantStopRef.current) {
      setStatus('idle')
      setError(releasedEarlyError(await permissionBefore, performance.now() - askedAt))
      afterTake()
      return
    }

    let recorder: MediaRecorder
    try {
      recorder = newRecorder(streamRef.current)
    } catch (err) {
      console.warn('[vajeha] recording not supported', err)
      releaseMic()
      setStatus('idle')
      setError('unavailable')
      return
    }
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    recorder.onstop = () => {
      clearTimer()
      recorderRef.current = null
      setStatus('idle')
      afterTake()
      const duration = (performance.now() - startedAtRef.current) / 1000
      if (duration < MIN_SECONDS || chunks.length === 0) {
        setError('tooShort')
        return
      }
      const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0].type || 'audio/mp4' })
      onRecordedRef.current({ blob, duration })
    }
    recorder.onerror = (e) => {
      console.warn('[vajeha] recording failed', e)
      clearTimer()
      recorder.onstop = null
      recorderRef.current = null
      releaseMic()
      setStatus('idle')
      setError('unavailable')
    }
    try {
      recorder.start()
    } catch (err) {
      console.warn('[vajeha] could not start recording', err)
      releaseMic()
      setStatus('idle')
      setError('unavailable')
      return
    }
    recorderRef.current = recorder
    startedAtRef.current = performance.now()
    setElapsed(0)
    setStatus('recording')
    timerRef.current = window.setInterval(() => {
      const secs = (performance.now() - startedAtRef.current) / 1000
      setElapsed(secs)
      if (secs >= MAX_SECONDS) stop()
    }, 100)
  }, [stop, releaseMic, afterTake])

  useEffect(() => {
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      clearTimer()
      const recorder = recorderRef.current
      if (recorder && recorder.state === 'recording') {
        recorder.onstop = null
        recorder.stop()
      }
      releaseMic()
    }
  }, [releaseMic])

  return { status, elapsed, error, start, stop, clearError: () => setError(null) }
}
