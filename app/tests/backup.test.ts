import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { MediaRecord } from '../src/data/types'

// fake-indexeddb can't round-trip jsdom Blobs, so serve real Blobs for the media listing.
const media: MediaRecord[] = [
  { id: 'v1', kind: 'audio', mime: 'audio/webm', createdAt: 1, blob: new Blob(['voice-bytes'], { type: 'audio/webm' }) },
]
vi.mock('../src/data/repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/data/repo')>()
  return { ...actual, listMedia: vi.fn(async () => media) }
})

const repo = await import('../src/data/repo')
const { exportBackup, importBackup } = await import('../src/data/backup')
const { freshDb, seedFamily } = await import('./helpers')
const { base64ToBlob, blobToBase64 } = await import('../src/lib/blob')

beforeEach(freshDb)

describe('backup round trip', () => {
  test('export then restore brings back boards, cards and recordings', async () => {
    const board = await seedFamily()
    const file = await exportBackup()
    const parsed = JSON.parse(await file.text())
    expect(parsed.media[0].data).toBe(btoa('voice-bytes'))
    await repo.deleteBoard(board.id)
    expect(await repo.listCards()).toHaveLength(0)
    await importBackup(file)
    expect(await repo.listCards()).toHaveLength(12)
    expect(await repo.listBoards()).toHaveLength(1)
    expect((await repo.getMedia('v1'))?.mime).toBe('audio/webm')
    expect((await repo.loadSettings()).onboarded).toBe(true)
  })

  test('a file with a card missing its word is refused and the board stays as it was', async () => {
    await seedFamily()
    const parsed = JSON.parse(await (await exportBackup()).text())
    parsed.cards[0].content.fa = {}
    await expect(importBackup(new Blob([JSON.stringify(parsed)]))).rejects.toThrow()
    expect(await repo.listCards()).toHaveLength(12)
  })

  test('base64 helpers are lossless for binary data', async () => {
    const bytes = new Uint8Array([0, 255, 1, 128, 64])
    const b64 = await blobToBase64(new Blob([bytes]))
    const back = new Uint8Array(await base64ToBlob(b64, 'application/octet-stream').arrayBuffer())
    expect([...back]).toEqual([...bytes])
  })
})
