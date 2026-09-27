import { beforeEach, describe, expect, test } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import * as repo from '../src/data/repo'
import { resetDbForTests } from '../src/data/db'
import { createFirstBoard, createStarterCards } from '../src/data/starter'
import { parseBackup } from '../src/data/backup'

beforeEach(async () => {
  await resetDbForTests()
  globalThis.indexedDB = new IDBFactory()
})

describe('local repository', () => {
  test('settings default on first launch and persist', async () => {
    const s = await repo.loadSettings()
    expect(s.onboarded).toBe(false)
    await repo.saveSettings({ ...s, language: 'fa', onboarded: true })
    expect((await repo.loadSettings()).language).toBe('fa')
  })

  test('a device saved before columns existed keeps its chosen card size as columns', async () => {
    const s = await repo.loadSettings()
    const { columns: _c, ...legacy } = s
    await repo.saveSettings({ ...legacy, cardSize: 'l' } as unknown as typeof s)
    expect((await repo.loadSettings()).columns).toBe(2)
  })

  test('a backup made before columns existed restores with matching columns', () => {
    const text = JSON.stringify({ format: 'vajeha-backup', version: 1, boards: [], cards: [], media: [], settings: { cardSize: 's' } })
    expect(parseBackup(text).settings.columns).toBe(4)
  })

  test('boards and cards round-trip', async () => {
    const board = createFirstBoard(1)
    await repo.saveBoard(board)
    await repo.saveCards(createStarterCards(board.id, 1))
    expect(await repo.listBoards()).toHaveLength(1)
    expect(await repo.listCards()).toHaveLength(12)
  })

  test('deleting a card removes its media', async () => {
    const board = createFirstBoard(1)
    const img = await repo.putMedia('image', new Blob(['i']))
    const card = { ...createStarterCards(board.id, 1)[0], imageId: img.id }
    await repo.saveCards([card])
    await repo.deleteCard(card)
    expect(await repo.getMedia(img.id)).toBeUndefined()
    expect(await repo.listCards()).toHaveLength(0)
  })

  test('deleting a board removes its cards', async () => {
    const a = createFirstBoard(1)
    const b = { ...createFirstBoard(2), order: 1 }
    await repo.saveBoard(a)
    await repo.saveBoard(b)
    await repo.saveCards([...createStarterCards(a.id, 1), ...createStarterCards(b.id, 1).slice(0, 2)])
    await repo.deleteBoard(b.id)
    expect((await repo.listCards()).every((c) => c.boardId === a.id)).toBe(true)
    expect(await repo.listBoards()).toHaveLength(1)
  })
})

describe('backup validation', () => {
  test('rejects files that are not Vajeha backups', () => {
    expect(() => parseBackup('{"hello":1}')).toThrow()
    expect(() => parseBackup('not json')).toThrow()
  })

  test('accepts a well-formed backup', () => {
    const board = createFirstBoard(1)
    const text = JSON.stringify({
      format: 'vajeha-backup',
      version: 1,
      exportedAt: 1,
      settings: { language: 'fa' },
      boards: [board],
      cards: createStarterCards(board.id, 1),
      media: [],
    })
    const parsed = parseBackup(text)
    expect(parsed.settings.language).toBe('fa')
    expect(parsed.settings.onboarded).toBe(true)
    expect(parsed.cards).toHaveLength(12)
  })
})
