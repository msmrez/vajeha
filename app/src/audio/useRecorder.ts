import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export type RecorderStatus = 'idle' | 'starting' | 'recording'
export type RecorderError = 'blocked' | 'unavailable' | 'tooShort' | null

export interface Recording {
  readonly blob: Blob
  readonly duration: number
}

const MIN_SECONDS = 0.5
const MAX_SECONDS = 30
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus']

function pickMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return undefined
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m))
}

export function isRecordingSupported(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

/**
 * Hold-to-record. `start()` on press, `stop()` on release. The microphone stream is kept open
 * while the editor is visible so a second take starts instantly.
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

  const stop = useCallback(() => {
    wantStopRef.current = true
    const recorder = recorderRef.current
    if (recorder && recorder.state === 'recording') recorder.stop()
  }, [])

  const start = useCallback(async () => {
    // Guard with a ref: a second press while the mic permission prompt is open must not open a second stream.
    if (recorderRef.current || startingRef.current) {
      wantStopRef.current = false
      return
    }
    if (!isRecordingSupported()) {
      setError('unavailable')
      return
    }
    setError(null)
    wantStopRef.current = false
    setStatus('starting')
    startingRef.current = true
    try {
      if (!streamRef.current || streamRef.current.getAudioTracks().every((t) => t.readyState === 'ended')) {
        streamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
      }
    } catch (err) {
      console.warn('[vajeha] microphone unavailable', err)
      setStatus('idle')
      setError(err instanceof DOMException && err.name === 'NotAllowedError' ? 'blocked' : 'unavailable')
      return
    } finally {
      startingRef.current = false
    }
    // The editor closed while the permission prompt was open: release the mic.
    if (unmountedRef.current) {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      return
    }
    // Released while the permission prompt was open: keep the mic warm, but don't record.
    if (wantStopRef.current) {
      setStatus('idle')
      return
    }

    const mime = pickMime()
    const recorder = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined)
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    recorder.onstop = () => {
      clearTimer()
      recorderRef.current = null
      setStatus('idle')
      const duration = (performance.now() - startedAtRef.current) / 1000
      if (duration < MIN_SECONDS || chunks.length === 0) {
        setError('tooShort')
        return
      }
      const blob = new Blob(chunks, { type: recorder.mimeType || mime || 'audio/webm' })
      onRecordedRef.current({ blob, duration })
    }
    recorderRef.current = recorder
    startedAtRef.current = performance.now()
    setElapsed(0)
    recorder.start()
    setStatus('recording')
    timerRef.current = window.setInterval(() => {
      const secs = (performance.now() - startedAtRef.current) / 1000
      setElapsed(secs)
      if (secs >= MAX_SECONDS) stop()
    }, 100)
  }, [stop])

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
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  return { status, elapsed, error, start, stop, clearError: () => setError(null) }
}
