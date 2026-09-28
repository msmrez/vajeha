import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { PRESS_DELAY_MS, TAP_MS, usePressToRecord } from '../src/audio/usePressToRecord'
import { SCROLL_QUIET_MS } from '../src/lib/scrollGuard'

const fakeRecorder = () => ({ status: 'idle' as const, start: vi.fn(async () => {}), stop: vi.fn() })

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('record button press', () => {
  test('a hold opens the microphone only after the short delay, and stops on release', () => {
    const recorder = fakeRecorder()
    const { result } = renderHook(() => usePressToRecord(recorder))
    act(() => result.current.press())
    vi.advanceTimersByTime(PRESS_DELAY_MS - 1)
    expect(recorder.start).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(recorder.start).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(TAP_MS)
    act(() => result.current.release())
    expect(recorder.stop).toHaveBeenCalled()
  })

  test('a scroll that starts on the button (press then cancel) never opens the microphone', () => {
    const recorder = fakeRecorder()
    const { result } = renderHook(() => usePressToRecord(recorder))
    act(() => result.current.press())
    vi.advanceTimersByTime(PRESS_DELAY_MS / 2)
    act(() => result.current.cancel())
    vi.advanceTimersByTime(PRESS_DELAY_MS * 4)
    expect(recorder.start).not.toHaveBeenCalled()
  })

  test('a quick tap still starts recording straight away, in tap mode', () => {
    const recorder = fakeRecorder()
    const { result } = renderHook(() => usePressToRecord(recorder))
    act(() => result.current.press())
    act(() => result.current.release())
    expect(recorder.start).toHaveBeenCalledTimes(1)
    expect(recorder.stop).not.toHaveBeenCalled()
    vi.advanceTimersByTime(PRESS_DELAY_MS * 4)
    expect(recorder.start).toHaveBeenCalledTimes(1)
  })

  test('a touch right after scrolling is taken as stopping the scroll, not as a press', () => {
    const recorder = fakeRecorder()
    const { result } = renderHook(() => usePressToRecord(recorder))
    document.dispatchEvent(new Event('scroll'))
    act(() => result.current.press())
    act(() => result.current.release())
    vi.advanceTimersByTime(PRESS_DELAY_MS * 4)
    expect(recorder.start).not.toHaveBeenCalled()
    vi.advanceTimersByTime(SCROLL_QUIET_MS)
    act(() => result.current.press())
    vi.advanceTimersByTime(PRESS_DELAY_MS)
    expect(recorder.start).toHaveBeenCalledTimes(1)
  })
})
