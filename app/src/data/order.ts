import type { Card } from './types'

/** Cards of a board in their stable, parent-defined order. Never sorts by anything else. */
export function sortByOrder<T extends { readonly order: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order)
}

/** Returns a new array with the item at `from` moved to `to`. */
export function move<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items]
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** Assigns sequential `order` values; returns only cards whose order actually changed. */
export function renumber(cards: readonly Card[], now: number): { all: Card[]; changed: Card[] } {
  const all = cards.map((card, index) => (card.order === index ? card : { ...card, order: index, updatedAt: now }))
  const changed = all.filter((card, index) => card !== cards[index])
  return { all, changed }
}

export function nextOrder(cards: readonly Card[]): number {
  return cards.reduce((max, c) => Math.max(max, c.order), -1) + 1
}
