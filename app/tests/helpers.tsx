import { act, fireEvent, render, screen } from '@testing-library/react'
import { IDBFactory } from 'fake-indexeddb'
import App from '../src/App'
import { resetDbForTests } from '../src/data/db'
import * as repo from '../src/data/repo'
import { createFirstBoard, createStarterCards } from '../src/data/starter'
import { DEFAULT_SETTINGS, type Card, type Settings } from '../src/data/types'
import { hashPin } from '../src/lib/pin'

export const PIN = '1234'

export async function freshDb() {
  await resetDbForTests()
  globalThis.indexedDB = new IDBFactory()
}

/** A family that finished onboarding: starter board, PIN 1234. */
export async function seedFamily(opts: { settings?: Partial<Settings>; cards?: (boardId: string) => Card[] } = {}) {
  await freshDb()
  const board = createFirstBoard(1)
  await repo.saveBoard(board)
  await repo.saveCards(opts.cards ? opts.cards(board.id) : createStarterCards(board.id, 1))
  await repo.saveSettings({
    ...DEFAULT_SETTINGS,
    // Most tests read the English wording; Persian ones pass { language: 'fa' }.
    language: 'en',
    onboarded: true,
    activeBoardId: board.id,
    pinSalt: 's',
    pinHash: await hashPin(PIN, 's'),
    ...opts.settings,
  })
  return board
}

export async function renderApp() {
  let utils!: ReturnType<typeof render>
  await act(async () => {
    utils = render(<App />)
  })
  return utils
}

export const typePin = async (pin = PIN) => {
  for (const d of pin) fireEvent.click(await screen.findByRole('button', { name: d }))
}

/** Hold the parent corner for the full 2 seconds. */
export const holdCorner = async () => {
  const corner = screen.getByRole('button', { name: /Parent controls|بخش والدین/ })
  fireEvent.pointerDown(corner, { pointerId: 1 })
  await act(() => new Promise((r) => setTimeout(r, 2200)))
}

export async function openParent() {
  await screen.findByRole('button', { name: /Parent controls/ })
  await holdCorner()
  await typePin()
  await screen.findByText(/Tap a card to edit it/)
}
