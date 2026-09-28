import { describe, expect, test } from 'vitest'
import { cardsLookSmall, estimatedCardWidth } from '../src/lib/cardSize'

describe('card size warning', () => {
  test('5 or 4 cards in a row are too small on a small phone; 3 are fine', () => {
    expect(cardsLookSmall(5, 360)).toBe(true)
    expect(cardsLookSmall(4, 360)).toBe(true)
    expect(cardsLookSmall(3, 360)).toBe(false)
  })

  test('a tablet has room for 5 cards in a row', () => {
    expect(cardsLookSmall(5, 820)).toBe(false)
    expect(estimatedCardWidth(5, 820)).toBeGreaterThan(120)
  })
})
