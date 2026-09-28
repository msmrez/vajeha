import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import * as repo from '../src/data/repo'
import { createStarterCards } from '../src/data/starter'
import { openParent, renderApp, seedFamily, typePin } from './helpers'

beforeEach(() => {
  Element.prototype.setPointerCapture = () => {}
})
afterEach(cleanup)

const tapCard = async (name: string) => {
  const [card] = await screen.findAllByRole('button', { name })
  await act(async () => {
    fireEvent.click(card)
  })
}

/** Row text without the bidi isolates that wrap every inserted number. */
const textOf = (el: Element) => (el.textContent ?? '').replace(/[\u2068\u2069]/g, '')

/** The starter board, with an English voice on Water. */
const seedVoicedWater = async (settings: Parameters<typeof seedFamily>[0] = {}) => {
  const board = await seedFamily({
    ...settings,
    cards: (boardId) =>
      createStarterCards(boardId, 1).map((c) =>
        c.content.en.label === 'Water' ? { ...c, content: { ...c.content, en: { ...c.content.en, audioId: 'voice-water', audioDuration: 1 } } } : c,
      ),
  })
  await repo.putMedia('audio', new Blob(['w'], { type: 'audio/webm' }), 'voice-water')
  return board
}

describe('usage log', () => {
  test('a tap on the child board is counted, with its card and language', async () => {
    await seedVoicedWater()
    await renderApp()
    await tapCard('Water')
    await waitFor(async () => expect(await repo.listTaps()).toHaveLength(1), { timeout: 5000 })
    const [card] = (await repo.listCards()).filter((c) => c.content.en.label === 'Water')
    const [logged] = await repo.listTaps()
    expect(logged.cardId).toBe(card.id)
    expect(logged.lang).toBe('en')
  })

  test('a tap on a card with no voice is not counted: nothing was said', async () => {
    await seedVoicedWater()
    await renderApp()
    await tapCard('Mom')
    await act(() => new Promise((r) => setTimeout(r, 100)))
    expect(await repo.listTaps()).toHaveLength(0)
  })

  test('nothing is counted when the parent turned counting off', async () => {
    await seedVoicedWater({ settings: { usageLog: false } })
    await renderApp()
    await tapCard('Water')
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(await repo.listTaps()).toHaveLength(0)
  })

  test('the usage screen shows the total, each card and cards not tapped yet', async () => {
    const board = await seedFamily()
    const cards = await repo.listCards()
    const water = cards.find((c) => c.content.en.label === 'Water')!
    const mom = cards.find((c) => c.content.en.label === 'Mom')!
    const now = Date.now()
    for (const [card, n] of [[water, 3], [mom, 1]] as const) {
      for (let i = 0; i < n; i++) await repo.logTap({ cardId: card.id, boardId: board.id, lang: 'en', at: now - i * 1000 })
    }
    await renderApp()
    await openParent()
    fireEvent.click(screen.getByRole('button', { name: /Usage report/ }))
    await screen.findByRole('heading', { name: 'How the board is used' })
    const hero = await screen.findByRole('region', { name: 'taps in the last 7 days' })
    expect(within(hero).getByText('4')).toBeTruthy()
    const rows = document.querySelectorAll('.usage-cards li')
    expect(rows).toHaveLength(2)
    expect(textOf(rows[0])).toContain('Water')
    expect(textOf(rows[0])).toContain('3 taps')
    expect(textOf(rows[1])).toContain('1 tap')
    expect(screen.getByRole('heading', { name: 'Not tapped in this period' })).toBeTruthy()
    expect(document.querySelectorAll('.usage-unused li')).toHaveLength(10)

    fireEvent.click(screen.getByRole('button', { name: 'Clear usage history' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear usage history' }))
    await screen.findByText('Usage history cleared')
    expect(await repo.listTaps()).toHaveLength(0)
    await screen.findByText(/No taps yet/)
  }, 30000)

  test('the usage screen reads naturally in Persian', async () => {
    const board = await seedFamily({ settings: { language: 'fa' } })
    const [first] = await repo.listCards()
    await repo.logTap({ cardId: first.id, boardId: board.id, lang: 'fa', at: Date.now() })
    await renderApp()
    await screen.findByRole('button', { name: /بخش والدین/ })
    const { holdCorner } = await import('./helpers')
    await holdCorner()
    await typePin('۱۲۳۴')
    fireEvent.click(await screen.findByRole('button', { name: /گزارش استفاده/ }))
    await screen.findByRole('heading', { name: 'تابلو چطور استفاده می‌شود' })
    await waitFor(() => expect(document.querySelector('.usage-hero-value')?.textContent).toBe('۱'))
    expect(textOf(document.querySelector('.usage-cards li')!)).toContain('۱ بار')
  }, 30000)
})

describe('card sizes', () => {
  test('the parent makes a card bigger; the child board gives it 2×2 cells', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    await screen.findByText('Edit card')
    expect(screen.getByRole('button', { name: 'Smaller' })).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Bigger' }))
    await screen.findByText('Big')
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await screen.findByText(/Tap a card to edit it/)
    const water = (await repo.listCards()).find((c) => c.content.en.label === 'Water')!
    expect(water.size).toBe(2)
    expect(document.querySelector('.manage-tile[data-span="2"]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Back to board' }))
    const card = (await screen.findAllByRole('button', { name: 'Water' }))[0]
    expect(card.getAttribute('data-span')).toBe('2')
  }, 30000)

  test('a big card never spans more cells than the row has', async () => {
    await seedFamily({
      settings: { columns: 2 },
      cards: (boardId) => createStarterCards(boardId, 1).map((c, i) => (i === 0 ? { ...c, size: 3 } : c)),
    })
    await renderApp()
    const card = (await screen.findAllByRole('button', { name: 'Water' }))[0]
    expect(card.getAttribute('data-span')).toBe('2')
  })

  test('resetting sizes asks for the PIN, then makes every card normal again', async () => {
    await seedFamily({
      cards: (boardId) => createStarterCards(boardId, 1).map((c, i) => (i < 2 ? { ...c, size: i + 2 } : c)) as never,
    })
    await renderApp()
    await openParent()
    fireEvent.click(await screen.findByRole('button', { name: 'Reset card sizes' }))
    await typePin('9999')
    await screen.findByText('That PIN is not right.')
    expect((await repo.listCards()).filter((c) => (c.size ?? 1) > 1)).toHaveLength(2)
    await typePin()
    await screen.findByText('Every card is back to normal size')
    expect((await repo.listCards()).filter((c) => (c.size ?? 1) > 1)).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Reset card sizes' })).toBeNull()
  }, 30000)
})
