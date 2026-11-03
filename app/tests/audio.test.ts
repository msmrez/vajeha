import { act, renderHook } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { voicePlayer } from '../src/audio/player'
import { isRecordingSupported, useRecorder } from '../src/audio/useRecorder'
import { FakeAudioContext } from './setup'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe('voice player', () => {
  test('decoded recordings play through Web Audio and a new play stops the old one', async () => {
    await voicePlayer.preload('x', new Blob(['x']))
    await voicePlayer.preload('y', new Blob(['y']))
    const heard: (string | null)[] = []
    const off = voicePlayer.subscribe((k) => heard.push(k))
    voicePlayer.play('card-x', 'x')
    voicePlayer.play('card-y', 'y')
    expect(FakeAudioContext.started).toHaveLength(2)
    expect(FakeAudioContext.stopped).toHaveLength(1)
    voicePlayer.stop()
    expect(heard).toEqual(['card-x', null, 'card-y', null])
    off()
  })

  test('a finished recording clears the playing card', async () => {
    await voicePlayer.preload('z', new Blob(['z']))
    const heard: (string | null)[] = []
    const off = voicePlayer.subscribe((k) => heard.push(k))
    voicePlayer.play('card-z', 'z')
    FakeAudioContext.started[0].onended?.()
    expect(heard).toEqual(['card-z', null])
    off()
  })

  test('a sleeping audio clock never holds a voice back to play it later', async () => {
    await voicePlayer.preload('s', new Blob(['s']))
    const ctx = (voicePlayer as unknown as { ctx: FakeAudioContext }).ctx
    ctx.state = 'suspended'
    ctx.resume = () => new Promise(() => undefined) // iPhone: an interrupted context may never wake
    const play = window.HTMLMediaElement.prototype.play as unknown as ReturnType<typeof vi.fn>
    play.mockClear()
    try {
      voicePlayer.play('card-s', 's')
      // Not queued on the sleeping clock: it speaks now through a media element instead.
      expect(FakeAudioContext.started).toHaveLength(0)
      expect(play).toHaveBeenCalledTimes(1)
    } finally {
      voicePlayer.stop()
      ctx.state = 'running'
      ctx.resume = () => Promise.resolve()
    }
  })

  test('a voice that never reports its end is cleared once its length has passed', async () => {
    vi.useFakeTimers()
    try {
      await voicePlayer.preload('w', new Blob(['w']))
      const heard: (string | null)[] = []
      const off = voicePlayer.subscribe((k) => heard.push(k))
      voicePlayer.play('card-w', 'w')
      vi.advanceTimersByTime(900)
      expect(voicePlayer.playingKey()).toBe('card-w')
      vi.advanceTimersByTime(2000)
      expect(voicePlayer.playingKey()).toBeNull()
      // It is stopped, so it can never start late either.
      expect(FakeAudioContext.stopped).toHaveLength(1)
      expect(heard).toEqual(['card-w', null])
      off()
    } finally {
      vi.useRealTimers()
    }
  })

  test('a voice played without a known length is still cleared after the longest possible voice', async () => {
    const ctx = (voicePlayer as unknown as { ctx: FakeAudioContext }).ctx
    ctx.state = 'suspended'
    ctx.resume = () => new Promise(() => undefined)
    vi.useFakeTimers()
    try {
      // A media element whose length is never reported (Chrome recordings say Infinity) and never ends.
      voicePlayer.play('card-n', 'n', new Blob(['n']))
      vi.advanceTimersByTime(29_000)
      expect(voicePlayer.playingKey()).toBe('card-n')
      vi.advanceTimersByTime(3_000)
      expect(voicePlayer.playingKey()).toBeNull()
    } finally {
      vi.useRealTimers()
      voicePlayer.stop()
      ctx.state = 'running'
      ctx.resume = () => Promise.resolve()
    }
  })

  test('play reports whether sound really started', async () => {
    expect(await voicePlayer.play('nobody', 'missing')).toBe(false)
    await voicePlayer.preload('ok', new Blob(['ok']))
    expect(await voicePlayer.play('card-ok', 'ok')).toBe(true)
    voicePlayer.stop()
  })

  test('unknown recordings do nothing; forget removes cached ones', async () => {
    voicePlayer.play('nobody', 'missing')
    expect(FakeAudioContext.started).toHaveLength(0)
    await voicePlayer.preload('f', new Blob(['f']))
    expect(voicePlayer.isReady('f')).toBe(true)
    voicePlayer.forget('f')
    expect(voicePlayer.isReady('f')).toBe(false)
  })
})

describe('hold-to-record', () => {
  test('supported in this environment', () => {
    expect(isRecordingSupported()).toBe(true)
  })

  test('a proper hold produces a recording with its duration', async () => {
    const onRecorded = vi.fn()
    const { result } = renderHook(() => useRecorder(onRecorded))
    await act(() => result.current.start())
    expect(result.current.status).toBe('recording')
    await act(() => wait(600))
    act(() => result.current.stop())
    expect(onRecorded).toHaveBeenCalledTimes(1)
    expect(onRecorded.mock.calls[0][0].duration).toBeGreaterThanOrEqual(0.5)
    expect(result.current.status).toBe('idle')
  })

  test('releasing before the microphone opens records nothing', async () => {
    const onRecorded = vi.fn()
    const { result } = renderHook(() => useRecorder(onRecorded))
    let started!: Promise<void>
    act(() => {
      started = result.current.start()
      result.current.stop()
    })
    await act(() => started)
    expect(result.current.status).toBe('idle')
    expect(onRecorded).not.toHaveBeenCalled()
  })

  test('a second press while the microphone is opening does not open a second stream', async () => {
    const gum = navigator.mediaDevices.getUserMedia as unknown as ReturnType<typeof vi.fn>
    gum.mockClear()
    const { result } = renderHook(() => useRecorder(vi.fn()))
    await act(async () => {
      const a = result.current.start()
      const b = result.current.start()
      await Promise.all([a, b])
    })
    expect(gum).toHaveBeenCalledTimes(1)
  })

  test('a blocked microphone is reported', async () => {
    const gum = navigator.mediaDevices.getUserMedia as unknown as ReturnType<typeof vi.fn>
    gum.mockRejectedValueOnce(new DOMException('no', 'NotAllowedError'))
    const { result } = renderHook(() => useRecorder(vi.fn()))
    await act(() => result.current.start())
    expect(result.current.error).toBe('blocked')
  })
})
