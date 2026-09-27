import { describe, expect, test } from 'vitest'
import { clampCrop, coverSize } from '../src/lib/image'
import { hashPin, verifyPin } from '../src/lib/pin'

describe('photo crop', () => {
  test('cover fit makes the short side fill the square', () => {
    expect(coverSize(2000, 1000, 1)).toEqual({ w: 2, h: 1 })
  })

  test('crop never leaves empty edges', () => {
    const c = clampCrop({ zoom: 1, x: 5, y: 5 }, 2000, 1000)
    expect(c.x).toBe(0.5)
    expect(c.y).toBe(0)
    expect(clampCrop({ zoom: 0.2, x: 0, y: 0 }, 100, 100).zoom).toBe(1)
  })
})

describe('parent PIN', () => {
  test('verifies only the right PIN', async () => {
    const hash = await hashPin('1234', 'salt')
    expect(await verifyPin('1234', 'salt', hash)).toBe(true)
    expect(await verifyPin('4321', 'salt', hash)).toBe(false)
    expect(await verifyPin('1234', null, null)).toBe(false)
  })
})
