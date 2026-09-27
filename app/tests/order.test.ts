import { describe, expect, test } from 'vitest'
import { move, nextOrder, renumber, sortByOrder } from '../src/data/order'
import { createStarterCards } from '../src/data/starter'

describe('card order', () => {
  const cards = createStarterCards('b1', 1)

  test('sortByOrder never sorts by label, only by parent order', () => {
    const shuffled = [cards[3], cards[0], cards[2], cards[1]]
    expect(sortByOrder(shuffled).map((c) => c.content.en.label)).toEqual(['Water', 'Food', 'Bathroom', 'Mom'])
  })

  test('move returns a new array and leaves the original untouched', () => {
    const input = ['a', 'b', 'c', 'd']
    const out = move(input, 0, 2)
    expect(out).toEqual(['b', 'c', 'a', 'd'])
    expect(input).toEqual(['a', 'b', 'c', 'd'])
  })

  test('move ignores out-of-range indexes', () => {
    expect(move(['a', 'b'], 0, 5)).toEqual(['a', 'b'])
  })

  test('renumber only reports cards whose position changed', () => {
    const moved = move(cards, 0, 1)
    const { all, changed } = renumber(moved, 99)
    expect(all.map((c) => c.order)).toEqual(all.map((_, i) => i))
    expect(changed).toHaveLength(2)
    expect(changed.every((c) => c.updatedAt === 99)).toBe(true)
  })

  test('nextOrder appends after the last card', () => {
    expect(nextOrder(cards)).toBe(cards.length)
    expect(nextOrder([])).toBe(0)
  })
})
