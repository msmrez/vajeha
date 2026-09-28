import { describe, expect, test } from 'vitest'
import { haloPosition } from '../src/lib/halo'

const rect = (left: number, top: number, size = 60) => ({ left, top, width: size, height: size }) as DOMRect

describe('parent corner ring', () => {
  test('stays fully on screen when the button is in a corner, with the finger still inside it', () => {
    const phone = { width: 390, height: 844 }
    for (const button of [rect(314, 10), rect(16, 10)]) {
      const { left, top } = haloPosition(button, phone)
      expect(left).toBeGreaterThanOrEqual(8)
      expect(left + 120).toBeLessThanOrEqual(phone.width - 8)
      expect(top).toBeGreaterThanOrEqual(8)
      const finger = { x: button.left + 30, y: button.top + 30 }
      const centre = { x: left + 60, y: top + 60 }
      expect(Math.hypot(finger.x - centre.x, finger.y - centre.y)).toBeLessThan(50)
    }
  })

  test('is centred on the button when there is room', () => {
    expect(haloPosition(rect(200, 300), { width: 800, height: 800 })).toEqual({ left: 170, top: 270 })
  })
})
