import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import * as repo from '../src/data/repo'
import { holdCorner, openParent, renderApp, seedFamily, typePin } from './helpers'

beforeEach(() => {
  Element.prototype.setPointerCapture = () => {}
})
afterEach(cleanup)

const holdRecord = async (panelLang: 'en' | 'fa') => {
  const btn = document.querySelector(`.lang-panel[data-lang="${panelLang}"] .btn-record`) as HTMLElement
  fireEvent.pointerDown(btn, { pointerId: 2 })
  await waitFor(() => expect(btn.hasAttribute('data-recording')).toBe(true))
  await act(() => new Promise((r) => setTimeout(r, 650)))
  fireEvent.pointerUp(btn, { pointerId: 2 })
}

describe('card editor', () => {
  test('create a card with labels in both languages and an English recording', async () => {
    await seedFamily({ cards: () => [] })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add card' })[0])
    await screen.findByText('New card')
    fireEvent.change(document.querySelector('input[lang="en"]')!, { target: { value: 'Cup' } })
    fireEvent.change(document.querySelector('input[lang="fa"]')!, { target: { value: 'لیوان' } })
    await holdRecord('en')
    await screen.findByRole('button', { name: /Play/ })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await screen.findByText(/Tap a card to edit it/)
    const [card] = await repo.listCards()
    expect(card.content.en.label).toBe('Cup')
    expect(card.content.fa.label).toBe('لیوان')
    expect(card.content.en.audioId).toBeTruthy()
    expect(card.content.fa.audioId).toBeNull()
    expect(await repo.getMedia(card.content.en.audioId!)).toBeDefined()
  }, 30000)

  test('a too-short hold asks the parent to keep holding', async () => {
    await seedFamily({ cards: () => [] })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add card' })[0])
    const btn = (await screen.findAllByRole('button', { name: 'Hold to record' }))[0]
    fireEvent.pointerDown(btn, { pointerId: 3 })
    await waitFor(() => expect(btn.hasAttribute('data-recording')).toBe(true))
    // Longer than a tap, shorter than the half-second minimum take.
    await act(() => new Promise((r) => setTimeout(r, 400)))
    fireEvent.pointerUp(btn, { pointerId: 3 })
    await screen.findByText('Keep holding while you speak.')
  }, 30000)

  test('a quick tap starts recording and the next tap stops it, for parents who can’t hold', async () => {
    await seedFamily({ cards: () => [] })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add card' })[0])
    await screen.findByRole('heading', { name: 'New card' })
    const btn = document.querySelector('.lang-panel[data-lang="en"] .btn-record') as HTMLElement
    fireEvent.pointerDown(btn, { pointerId: 4 })
    fireEvent.pointerUp(btn, { pointerId: 4 })
    await waitFor(() => expect(btn.hasAttribute('data-recording')).toBe(true))
    await act(() => new Promise((r) => setTimeout(r, 700)))
    expect(btn.hasAttribute('data-recording')).toBe(true)
    expect(btn.textContent).toContain('tap to stop')
    fireEvent.pointerDown(btn, { pointerId: 5 })
    fireEvent.pointerUp(btn, { pointerId: 5 })
    await screen.findByRole('button', { name: /Play/ })
    expect(screen.queryByText('Keep holding while you speak.')).toBeNull()
  }, 30000)

  test('in English, a card cannot be saved without its English word', async () => {
    await seedFamily({ cards: () => [] })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add card' })[0])
    await screen.findByRole('heading', { name: 'New card' })
    fireEvent.change(document.querySelector('input[lang="fa"]')!, { target: { value: 'آب' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await screen.findByText('Write the English word for this card first.')
    const en = document.querySelector<HTMLInputElement>('input[lang="en"]')!
    expect(en.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(en)
    expect(await repo.listCards()).toHaveLength(0)
    fireEvent.change(en, { target: { value: 'Water' } })
    expect(screen.queryByText('Write the English word for this card first.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await screen.findByText(/Tap a card to edit it/)
    expect(await repo.listCards()).toHaveLength(1)
  }, 30000)

  test('in Persian, a card cannot be saved without its Persian word', async () => {
    await seedFamily({ settings: { language: 'fa' }, cards: () => [] })
    await renderApp()
    await screen.findByRole('button', { name: /بخش والدین/ })
    await holdCorner()
    await typePin('۱۲۳۴')
    await screen.findByText(/برای ویرایش روی کارت بزنید/)
    fireEvent.click(screen.getAllByRole('button', { name: 'افزودن کارت' })[0])
    await screen.findByRole('heading', { name: 'کارت جدید' })
    fireEvent.change(document.querySelector('input[lang="en"]')!, { target: { value: 'Water' } })
    fireEvent.click(screen.getByRole('button', { name: 'ذخیرهٔ کارت' }))
    await screen.findByText('اول کلمهٔ فارسی این کارت را بنویسید.')
    expect(await repo.listCards()).toHaveLength(0)
  }, 30000)

  test('leaving with changes asks: discard keeps the card unchanged, save stores it', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    await screen.findByText('Edit card')
    fireEvent.change(document.querySelector('input[lang="en"]')!, { target: { value: 'Juice' } })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    await screen.findByText('Save your changes?')
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    expect(screen.queryByText('Save your changes?')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }))
    await screen.findByText(/Tap a card to edit it/)
    expect((await repo.listCards()).some((c) => c.content.en.label === 'Juice')).toBe(false)

    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    fireEvent.change(await waitFor(() => document.querySelector('input[lang="en"]')!), { target: { value: 'Juice' } })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save card' }))
    await screen.findByText(/Tap a card to edit it/)
    await waitFor(async () => expect((await repo.listCards()).some((c) => c.content.en.label === 'Juice')).toBe(true))
  }, 30000)

  test('leaving a new card with a recording but no word asks first, instead of losing the recording', async () => {
    await seedFamily({ cards: () => [] })
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: 'Add card' })[0])
    await screen.findByRole('heading', { name: 'New card' })
    await holdRecord('en')
    await screen.findByRole('button', { name: /Play/ })
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save card' }))
    await screen.findByText('Write the English word for this card first.')
    expect(screen.getByRole('heading', { name: 'New card' })).toBeTruthy()
    // Save points to the empty word once the dialog has let go of focus.
    await waitFor(() => expect(document.activeElement).toBe(document.querySelector('.lang-panel[data-lang="en"] input')))
    expect(await repo.listCards()).toHaveLength(0)
  }, 30000)

  test('parent mode locks after a quiet while, but never while a card has unsaved changes', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    await screen.findByText('Edit card')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      fireEvent.change(document.querySelector('input[lang="en"]')!, { target: { value: 'Juice' } })
      await act(async () => {
        vi.advanceTimersByTime(6 * 60 * 1000)
      })
      expect(screen.getByText('Edit card')).toBeTruthy()
      // Back to no changes: the lock runs again.
      fireEvent.change(document.querySelector('input[lang="en"]')!, { target: { value: 'Water' } })
      await act(async () => {
        vi.advanceTimersByTime(6 * 60 * 1000)
      })
      expect(screen.queryByText('Edit card')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  }, 30000)

  test('move later, hide and delete a card', async () => {
    await seedFamily()
    await renderApp()
    await openParent()
    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Move later' }))
    await waitFor(async () => {
      const cards = (await repo.listCards()).sort((a, b) => a.order - b.order)
      expect(cards[1].content.en.label).toBe('Water')
    })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Save card' }))
    await screen.findByText(/Tap a card to edit it/)
    const water = (await repo.listCards()).find((c) => c.content.en.label === 'Water')!
    expect(water.active).toBe(false)
    expect(water.order).toBe(1)

    fireEvent.click(screen.getAllByRole('button', { name: /Water/ })[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Delete card' }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await screen.findByText(/Tap a card to edit it/)
    expect((await repo.listCards()).some((c) => c.content.en.label === 'Water')).toBe(false)
  }, 30000)
})

describe('settings', () => {
  const openSettings = async () => {
    await openParent()
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await screen.findByRole('heading', { name: 'Settings' })
  }

  test('switching to Persian flips the whole interface and persists', async () => {
    await seedFamily()
    await renderApp()
    await openSettings()
    fireEvent.click(screen.getByRole('radio', { name: 'فارسی' }))
    await screen.findByRole('heading', { name: 'تنظیمات' })
    expect(document.documentElement.dir).toBe('rtl')
    expect((await repo.loadSettings()).language).toBe('fa')
  }, 30000)

  test('columns, labels and child name are saved', async () => {
    await seedFamily()
    await renderApp()
    await openSettings()
    fireEvent.click(screen.getByRole('radio', { name: '2' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show words under pictures' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Count taps' }))
    fireEvent.click(screen.getByRole('radio', { name: /^\W*3\W* s$/ }))
    const name = screen.getByLabelText('Name')
    fireEvent.change(name, { target: { value: 'Sara' } })
    fireEvent.blur(name)
    await waitFor(async () => {
      const s = await repo.loadSettings()
      expect(s.columns).toBe(2)
      expect(s.repeatWait).toBe(3)
      expect(s.showLabels).toBe(false)
      expect(s.usageLog).toBe(false)
      expect(s.childName).toBe('Sara')
    })
  }, 30000)

  test('boards: add, rename and delete a second board', async () => {
    await seedFamily()
    await renderApp()
    await openSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Add board' }))
    await waitFor(async () => expect(await repo.listBoards()).toHaveLength(2))
    const enFields = screen.getAllByLabelText('Name in English')
    fireEvent.change(enFields[1], { target: { value: 'School' } })
    fireEvent.blur(enFields[1])
    await waitFor(async () => expect((await repo.listBoards())[1].name.en).toBe('School'))
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete board' })[1])
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(async () => expect(await repo.listBoards()).toHaveLength(1))
  }, 30000)

  test('change PIN', async () => {
    await seedFamily()
    await renderApp()
    await openSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Change PIN' }))
    await typePin('7777')
    await screen.findByText('PIN changed')
    const s = await repo.loadSettings()
    const { verifyPin } = await import('../src/lib/pin')
    expect(await verifyPin('7777', s.pinSalt, s.pinHash)).toBe(true)
  }, 30000)

  test('restoring a backup asks first in the app’s own dialog, and rejects bad files', async () => {
    await seedFamily()
    await renderApp()
    await openSettings()
    const input = document.querySelector('input[accept*="json"]') as HTMLInputElement
    const bad = new File(['{"nope":1}'], 'x.json', { type: 'application/json' })
    fireEvent.change(input, { target: { files: [bad] } })
    await screen.findByText(/Restoring replaces everything/)
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await screen.findByText('This file is not a Vajeha backup.')
    expect(await repo.listCards()).toHaveLength(12)
  }, 30000)
})
