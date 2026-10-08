import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { PRESS_HOLD_MS, PRESS_SLOP_PX, startPendingPress } from '../src/audio/pendingPress'

const fire = (type: string, init: PointerEventInit = {}) =>
  window.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: 100, clientY: 100, ...init }))

describe('pending press (a touch that may turn into a scroll)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const start = () => {
    const onHold = vi.fn()
    const onEnd = vi.fn()
    const press = startPendingPress({ pointerId: 1, x: 100, y: 100, onHold, onEnd })
    return { onHold, onEnd, press }
  }

  test('a finger that stays put speaks once the hold time has passed', () => {
    const { onHold, onEnd } = start()
    vi.advanceTimersByTime(PRESS_HOLD_MS - 1)
    expect(onHold).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onHold).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })

  test('a finger that slides further than the slop is a scroll: nothing speaks', () => {
    const { onHold, onEnd } = start()
    fire('pointermove', { clientY: 100 + PRESS_SLOP_PX + 5 })
    vi.advanceTimersByTime(PRESS_HOLD_MS * 3)
    expect(onHold).not.toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalledWith('scrolled')
  })

  test('a small tremor of the finger is still a press', () => {
    const { onHold } = start()
    fire('pointermove', { clientY: 100 + PRESS_SLOP_PX - 2 })
    vi.advanceTimersByTime(PRESS_HOLD_MS)
    expect(onHold).toHaveBeenCalledTimes(1)
  })

  test('the browser taking the touch over for scrolling (pointercancel) drops the press', () => {
    const { onHold, onEnd } = start()
    fire('pointercancel')
    vi.advanceTimersByTime(PRESS_HOLD_MS * 3)
    expect(onHold).not.toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalledWith('scrolled')
  })

  test('any scrolling during the hold drops the press', () => {
    const { onHold, onEnd } = start()
    document.dispatchEvent(new Event('scroll'))
    vi.advanceTimersByTime(PRESS_HOLD_MS * 3)
    expect(onHold).not.toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalledWith('scrolled')
  })

  test('lifting before the hold time is a clean tap: it reports "lifted" so the click can speak', () => {
    const { onHold, onEnd } = start()
    fire('pointerup')
    vi.advanceTimersByTime(PRESS_HOLD_MS * 3)
    expect(onHold).not.toHaveBeenCalled()
    expect(onEnd).toHaveBeenCalledWith('lifted')
  })

  test('another finger moving or lifting does not affect this press', () => {
    const { onHold, onEnd } = start()
    fire('pointermove', { pointerId: 2, clientY: 400 })
    fire('pointerup', { pointerId: 2 })
    vi.advanceTimersByTime(PRESS_HOLD_MS)
    expect(onHold).toHaveBeenCalledTimes(1)
    expect(onEnd).not.toHaveBeenCalled()
  })

  test('abandon drops it silently and leaves no listeners behind', () => {
    const { onHold, onEnd, press } = start()
    press.abandon()
    fire('pointermove', { clientY: 900 })
    fire('pointercancel')
    vi.advanceTimersByTime(PRESS_HOLD_MS * 3)
    expect(onHold).not.toHaveBeenCalled()
    expect(onEnd).not.toHaveBeenCalled()
  })
})
