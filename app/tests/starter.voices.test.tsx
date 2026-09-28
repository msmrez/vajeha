import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import * as repo from '../src/data/repo'
import { renderApp, seedFamily } from './helpers'

beforeEach(() => {
  Element.prototype.setPointerCapture = () => {}
})
afterEach(cleanup)

/** Setup stopped right after the PIN, with the example words on the board. */
const seedAfterPin = () => seedFamily({ settings: { onboarded: false } })

const holdRecord = async () => {
  const btn = document.querySelector('.onb-voices .btn-record') as HTMLElement
  fireEvent.pointerDown(btn, { pointerId: 2 })
  await waitFor(() => expect(btn.hasAttribute('data-recording')).toBe(true))
  await act(() => new Promise((r) => setTimeout(r, 650)))
  fireEvent.pointerUp(btn, { pointerId: 2 })
}

describe('setup: the example words get the parent’s voice', () => {
  test('recording a word and tapping Next saves the voice on that card', async () => {
    await seedAfterPin()
    await renderApp()
    await screen.findByText('Now give each word your voice')
    await holdRecord()
    fireEvent.click(await screen.findByRole('button', { name: 'Next word' }))
    await waitFor(async () => {
      const water = (await repo.listCards()).find((c) => c.content.en.label === 'Water')!
      expect(water.content.en.audioId).toBeTruthy()
    })
    const others = (await repo.listCards()).filter((c) => c.content.en.label !== 'Water')
    expect(others.every((c) => c.content.en.audioId === null)).toBe(true)
  }, 30000)

  test('reopening the app resumes with the words that still have no voice', async () => {
    await seedAfterPin()
    const [first, ...rest] = (await repo.listCards()).sort((a, b) => a.order - b.order)
    await repo.saveCards([{ ...first, content: { ...first.content, en: { ...first.content.en, audioId: 'v', audioDuration: 1 } } }])
    await renderApp()
    await screen.findByText('Now give each word your voice')
    const step = (document.querySelector('.onb-step')?.textContent ?? '').replace(/[⁨⁩]/g, '')
    expect(step).toBe(`Word 1 of ${rest.length}`)
    expect(document.querySelector('.voices-card')?.textContent).toContain(rest[0].content.en.label)
  }, 30000)

  test('Finish later ends setup and opens the board', async () => {
    await seedAfterPin()
    await renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'Finish later' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Go to the board' }))
    await screen.findByText(/hold the small circle in the corner/)
    expect((await repo.loadSettings()).onboarded).toBe(true)
  }, 30000)
})
