import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { voicePlayer } from '../src/audio/player'
import { isAppleWebKit, isIos } from '../src/audio/session'
import { micErrorOf, mimeCandidates, releasedEarlyError, useRecorder } from '../src/audio/useRecorder'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/129.0 Mobile/15E148 Safari/604.1'
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36'

const realUA = navigator.userAgent
const setUA = (ua: string) => Object.defineProperty(navigator, 'userAgent', { configurable: true, value: ua })
const gum = () => navigator.mediaDevices.getUserMedia as unknown as ReturnType<typeof vi.fn>
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

afterEach(() => {
  setUA(realUA)
  vi.restoreAllMocks()
})

describe('iPhone detection and recording format', () => {
  test('every browser on an iPhone is WebKit; Chrome on a Mac or Android is not', () => {
    expect(isAppleWebKit(IPHONE_SAFARI)).toBe(true)
    expect(isAppleWebKit(IPHONE_CHROME)).toBe(true)
    expect(isAppleWebKit(MAC_CHROME)).toBe(false)
    expect(isAppleWebKit(ANDROID)).toBe(false)
  })

  test('an iPad counts as iOS even though it reports itself as a Mac (it has touch)', () => {
    const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'
    expect(isIos(IPAD, 5)).toBe(true)
    expect(isIos(IPAD, 0)).toBe(false) // a real Mac
    expect(isIos(IPHONE_CHROME, 5)).toBe(true)
    expect(isIos(ANDROID, 5)).toBe(false)
  })

  test('Apple records MP4 (its native format) first; others prefer WebM', () => {
    expect(mimeCandidates(true)[0]).toBe('audio/mp4')
    expect(mimeCandidates(false)[0]).toBe('audio/webm;codecs=opus')
  })

  test('letting go early only says "the mic is ready" when the permission prompt really appeared', () => {
    expect(releasedEarlyError('prompt', 100)).toBe('ready')
    expect(releasedEarlyError('granted', 900)).toBe('tooShort') // a slow iPhone mic, no prompt
    expect(releasedEarlyError('unknown', 900)).toBe('ready') // no Permissions API: guess from the wait
    expect(releasedEarlyError('unknown', 100)).toBe('tooShort')
  })

  test('microphone failures become messages a parent can act on', () => {
    expect(micErrorOf(new DOMException('', 'NotAllowedError'))).toBe('blocked')
    expect(micErrorOf(new DOMException('', 'NotReadableError'))).toBe('busy')
    expect(micErrorOf(new DOMException('', 'AbortError'))).toBe('busy')
    expect(micErrorOf(new DOMException('', 'NotFoundError'))).toBe('unavailable')
    expect(micErrorOf('weird')).toBe('unavailable')
  })
})

describe('recording on an iPhone', () => {
  test('the microphone is released after every take, so playback is not stuck on the earpiece', async () => {
    setUA(IPHONE_SAFARI)
    const stopTrack = vi.fn()
    gum().mockResolvedValueOnce({ getAudioTracks: () => [{ readyState: 'live' }], getTracks: () => [{ stop: stopTrack }] })
    const onRecorded = vi.fn()
    const { result } = renderHook(() => useRecorder(onRecorded))
    await act(() => result.current.start())
    await act(() => wait(600))
    act(() => result.current.stop())
    expect(onRecorded).toHaveBeenCalledTimes(1)
    expect(stopTrack).toHaveBeenCalled()
  })

  test('elsewhere the microphone stays open between takes for an instant second take', async () => {
    setUA(ANDROID)
    const stopTrack = vi.fn()
    gum().mockResolvedValueOnce({ getAudioTracks: () => [{ readyState: 'live' }], getTracks: () => [{ stop: stopTrack }] })
    const { result } = renderHook(() => useRecorder(vi.fn()))
    await act(() => result.current.start())
    await act(() => wait(600))
    act(() => result.current.stop())
    expect(stopTrack).not.toHaveBeenCalled()
  })

  test('the permission prompt taking the first hold says the mic is ready, instead of doing nothing', async () => {
    let grant!: (s: unknown) => void
    gum().mockImplementationOnce(() => new Promise((r) => (grant = r)))
    const onRecorded = vi.fn()
    const { result } = renderHook(() => useRecorder(onRecorded))
    let started!: Promise<void>
    act(() => {
      started = result.current.start()
    })
    act(() => result.current.stop()) // the prompt steals the touch
    await act(() => wait(450))
    grant({ getAudioTracks: () => [{ readyState: 'live' }], getTracks: () => [{ stop: vi.fn() }] })
    await act(() => started)
    expect(result.current.error).toBe('ready')
    expect(result.current.status).toBe('idle')
    expect(onRecorded).not.toHaveBeenCalled()
  })

  test('a busy microphone (a phone call) gets its own message', async () => {
    gum().mockRejectedValueOnce(new DOMException('in use', 'NotReadableError'))
    const { result } = renderHook(() => useRecorder(vi.fn()))
    await act(() => result.current.start())
    expect(result.current.error).toBe('busy')
    expect(result.current.status).toBe('idle')
  })

  test('a recorder that refuses the chosen format falls back to the browser default', async () => {
    const Real = globalThis.MediaRecorder
    const calls: unknown[] = []
    class Picky extends (Real as unknown as { new (s: unknown, o?: unknown): object }) {
      constructor(stream: unknown, options?: { mimeType?: string }) {
        calls.push(options)
        if (options?.mimeType) throw new DOMException('no', 'NotSupportedError')
        super(stream, options)
      }
    }
    Object.assign(Picky, { isTypeSupported: () => true })
    ;(globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = Picky
    try {
      const onRecorded = vi.fn()
      const { result } = renderHook(() => useRecorder(onRecorded))
      await act(() => result.current.start())
      expect(result.current.status).toBe('recording')
      expect(calls).toHaveLength(2)
      await act(() => wait(600))
      act(() => result.current.stop())
      expect(onRecorded).toHaveBeenCalledTimes(1)
    } finally {
      ;(globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = Real
    }
  })

  test('if recording cannot start at all, the button never gets stuck', async () => {
    const Real = globalThis.MediaRecorder
    class Broken {
      static isTypeSupported = () => false
      constructor() {
        throw new DOMException('no', 'NotSupportedError')
      }
    }
    ;(globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = Broken
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const { result } = renderHook(() => useRecorder(vi.fn()))
      await act(() => result.current.start())
      expect(result.current.status).toBe('idle')
      expect(result.current.error).toBe('unavailable')
    } finally {
      ;(globalThis as unknown as { MediaRecorder: unknown }).MediaRecorder = Real
    }
  })

  test('a tap asks iOS to play through the speaker even on silent', () => {
    const session = { type: 'auto' }
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: session })
    try {
      voicePlayer.unlock()
      expect(session.type).toBe('playback')
    } finally {
      delete (navigator as unknown as { audioSession?: unknown }).audioSession
    }
  })
})
