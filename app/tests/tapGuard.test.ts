import { describe, expect, test } from 'vitest'
import { DOUBLE_TAP_MS, createTapGuard } from '../src/audio/tapGuard'

function setup() {
  let t = 1000
  const guard = createTapGuard({ now: () => t })
  const advance = (ms: number) => {
    t += ms
  }
  return { guard, advance }
}

describe('tap guard', () => {
  test('a card that is still speaking ignores further taps', () => {
    const { guard, advance } = setup()
    expect(guard.accept('water', 0)).toBe(true)
    guard.playingChanged('water')
    advance(1000)
    expect(guard.accept('water', 0)).toBe(false)
  })

  test('once it has finished, the same card plays again', () => {
    const { guard, advance } = setup()
    guard.accept('water', 0)
    guard.playingChanged('water')
    advance(1500)
    guard.playingChanged(null)
    expect(guard.accept('water', 0)).toBe(true)
  })

  test('taps closer together than the double-tap window are ignored', () => {
    const { guard, advance } = setup()
    expect(guard.accept('water', 0)).toBe(true)
    advance(DOUBLE_TAP_MS - 1)
    expect(guard.accept('mom', 0)).toBe(false)
    advance(1)
    expect(guard.accept('mom', 0)).toBe(true)
  })

  test('a different card can interrupt a speaking card after the window', () => {
    const { guard, advance } = setup()
    guard.accept('water', 0)
    guard.playingChanged('water')
    advance(DOUBLE_TAP_MS)
    expect(guard.accept('mom', 0)).toBe(true)
  })

  test('with several fingers down, only the first tap counts until every finger lifts', () => {
    const { guard, advance } = setup()
    guard.fingerDown(1)
    guard.fingerDown(2)
    guard.fingerDown(3)
    guard.fingerUp(1)
    expect(guard.accept('water', 0)).toBe(true)
    advance(DOUBLE_TAP_MS * 2)
    guard.fingerUp(2)
    expect(guard.accept('mom', 0)).toBe(false)
    guard.fingerUp(3)
    expect(guard.accept('food', 0)).toBe(false)
    // A fresh touch starts a new gesture.
    guard.fingerDown(4)
    guard.fingerUp(4)
    expect(guard.accept('food', 0)).toBe(true)
  })

  test('a lift lost while the app was hidden does not silence later taps', () => {
    const { guard, advance } = setup()
    guard.fingerDown(1) // its lift never arrives
    guard.releaseFingers()
    guard.fingerDown(2)
    guard.fingerUp(2)
    expect(guard.accept('water', 0)).toBe(true)
    advance(DOUBLE_TAP_MS)
    guard.fingerDown(3)
    guard.fingerUp(3)
    expect(guard.accept('mom', 0)).toBe(true)
  })

  test('single-finger taps in a row are not treated as one gesture', () => {
    const { guard, advance } = setup()
    guard.fingerDown(1)
    guard.fingerUp(1)
    expect(guard.accept('water', 0)).toBe(true)
    advance(DOUBLE_TAP_MS)
    guard.fingerDown(2)
    guard.fingerUp(2)
    expect(guard.accept('mom', 0)).toBe(true)
  })

  test('taps without pointer events (keyboard, switch access) still work', () => {
    const { guard, advance } = setup()
    expect(guard.accept('water', 0)).toBe(true)
    advance(DOUBLE_TAP_MS)
    expect(guard.accept('mom', 0)).toBe(true)
  })

  test('repeat wait: the same card stays quiet until the wait has passed since it finished', () => {
    const { guard, advance } = setup()
    guard.accept('water', 3000)
    guard.playingChanged('water')
    advance(2000)
    guard.playingChanged(null)
    advance(2999)
    expect(guard.accept('water', 3000)).toBe(false)
    advance(1)
    expect(guard.accept('water', 3000)).toBe(true)
  })

  test('repeat wait does not hold back other cards', () => {
    const { guard, advance } = setup()
    guard.accept('water', 5000)
    guard.playingChanged('water')
    advance(1000)
    guard.playingChanged(null)
    advance(DOUBLE_TAP_MS)
    expect(guard.accept('mom', 5000)).toBe(true)
  })

  test('repeat wait counts from when a card was cut off, too', () => {
    const { guard, advance } = setup()
    guard.accept('water', 3000)
    guard.playingChanged('water')
    advance(500)
    guard.accept('mom', 3000)
    guard.playingChanged('mom')
    advance(1000)
    expect(guard.accept('water', 3000)).toBe(false)
    advance(2000)
    expect(guard.accept('water', 3000)).toBe(true)
  })

  test('a quiet (ignored) tap does not restart the double-tap window', () => {
    const { guard, advance } = setup()
    guard.accept('water', 0)
    advance(200)
    expect(guard.accept('mom', 0)).toBe(false)
    advance(100)
    expect(guard.accept('mom', 0)).toBe(true)
  })
})
