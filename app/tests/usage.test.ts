import { beforeEach, describe, expect, test } from 'vitest'
import * as repo from '../src/data/repo'
import { parseBackup } from '../src/data/backup'
import { createStarterCards } from '../src/data/starter'
import type { TapEvent } from '../src/data/types'
import { dayPartOf, rangeStart, summarizeUsage } from '../src/data/usage'
import { freshDb, seedFamily } from './helpers'

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime()
let seq = 0
const tap = (cardId: string, time: number): TapEvent => ({ id: `t${++seq}`, cardId, boardId: 'b', lang: 'en', at: time })

// Saturday 27 September 2025, 15:00 local time.
const NOW = at(2025, 9, 27, 15)

describe('usage summary', () => {
  test('"7 days" starts at midnight six days ago, so today counts', () => {
    expect(rangeStart('week', NOW)).toBe(at(2025, 9, 21, 0))
    expect(rangeStart('month', NOW)).toBe(at(2025, 8, 29, 0))
    expect(rangeStart('all', NOW)).toBeUndefined()
  })

  test('counts taps per card and per day, keeping empty days, and ignores older taps', () => {
    const taps = [
      tap('water', at(2025, 9, 27, 9)),
      tap('water', at(2025, 9, 27, 14)),
      tap('mom', at(2025, 9, 25, 19)),
      tap('mom', at(2025, 9, 20, 10)), // before the 7-day window
    ]
    const s = summarizeUsage(taps, 'week', NOW)
    expect(s.total).toBe(3)
    expect(s.activeDays).toBe(2)
    expect(s.perCard.get('water')).toBe(2)
    expect(s.perCard.get('mom')).toBe(1)
    expect(s.bucketUnit).toBe('day')
    expect(s.buckets.map((b) => b.count)).toEqual([0, 0, 0, 0, 1, 0, 2])
    expect(s.buckets[6].start).toBe(at(2025, 9, 27, 0))
    expect(s.dayParts).toEqual({ morning: 1, afternoon: 1, evening: 1, night: 0 })
  })

  test('"all time" groups by month from the first tap to now', () => {
    const s = summarizeUsage([tap('a', at(2025, 7, 3)), tap('a', at(2025, 9, 1))], 'all', NOW)
    expect(s.bucketUnit).toBe('month')
    expect(s.buckets.map((b) => b.count)).toEqual([1, 0, 1])
    expect(s.total).toBe(2)
  })

  test('no taps: zero everywhere, but the chart still has its days', () => {
    const s = summarizeUsage([], 'month', NOW)
    expect(s.total).toBe(0)
    expect(s.buckets).toHaveLength(30)
    expect(summarizeUsage([], 'all', NOW).buckets).toHaveLength(1)
  })

  test('parts of the day follow the local clock', () => {
    expect(dayPartOf(at(2025, 9, 27, 5))).toBe('morning')
    expect(dayPartOf(at(2025, 9, 27, 12))).toBe('afternoon')
    expect(dayPartOf(at(2025, 9, 27, 17))).toBe('evening')
    expect(dayPartOf(at(2025, 9, 27, 21))).toBe('night')
    expect(dayPartOf(at(2025, 9, 27, 4))).toBe('night')
  })
})

describe('usage log storage', () => {
  beforeEach(freshDb)

  test('logs taps and reads them back oldest first, optionally from a start time', async () => {
    await repo.logTap({ cardId: 'a', boardId: 'b', lang: 'fa', at: 200 })
    await repo.logTap({ cardId: 'b', boardId: 'b', lang: 'en', at: 100 })
    expect((await repo.listTaps()).map((t) => t.at)).toEqual([100, 200])
    expect((await repo.listTaps(150)).map((t) => t.cardId)).toEqual(['a'])
    await repo.clearTaps()
    expect(await repo.listTaps()).toEqual([])
  })

  test('old taps are pruned after the retention window', async () => {
    const now = 1_000 * repo.TAP_RETENTION_MS
    await repo.logTap({ cardId: 'old', boardId: 'b', lang: 'en', at: now - repo.TAP_RETENTION_MS - 1 })
    await repo.logTap({ cardId: 'new', boardId: 'b', lang: 'en', at: now - 1 })
    expect(await repo.pruneTaps(now)).toBe(1)
    expect((await repo.listTaps()).map((t) => t.cardId)).toEqual(['new'])
  })

  test('deleting a card or a board deletes its usage history too', async () => {
    const board = await seedFamily()
    const [water, mom] = await repo.listCards()
    await repo.logTap({ cardId: water.id, boardId: board.id, lang: 'en', at: 1 })
    await repo.logTap({ cardId: mom.id, boardId: board.id, lang: 'en', at: 2 })
    await repo.deleteCard(water)
    expect((await repo.listTaps()).map((t) => t.cardId)).toEqual([mom.id])
    await repo.deleteBoard(board.id)
    expect(await repo.listTaps()).toEqual([])
  })
})

describe('usage log in backups', () => {
  const base = { format: 'vajeha-backup', boards: [], cards: createStarterCards('b', 1), media: [], settings: {} }

  test('a version 2 file restores its taps and drops damaged entries', () => {
    const good = { id: 't', cardId: 'c', boardId: 'b', lang: 'fa', at: 5 }
    const parsed = parseBackup(JSON.stringify({ ...base, version: 2, taps: [good, { id: 1 }] }))
    expect(parsed.taps).toEqual([good])
  })

  test('a version 1 file (before the log existed) restores with an empty log and counting on', () => {
    const parsed = parseBackup(JSON.stringify({ ...base, version: 1 }))
    expect(parsed.taps).toEqual([])
    expect(parsed.settings.usageLog).toBe(true)
  })
})

describe('upgrading a device from before the usage log', () => {
  beforeEach(freshDb)

  test('a version 1 database keeps its cards and gains an empty log', async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('vajeha', 1)
      req.onupgradeneeded = () => {
        const db = req.result
        db.createObjectStore('settings')
        db.createObjectStore('boards', { keyPath: 'id' })
        const cards = db.createObjectStore('cards', { keyPath: 'id' })
        cards.createIndex('byBoard', 'boardId')
        db.createObjectStore('media', { keyPath: 'id' })
        createStarterCards('b', 1).forEach((c) => cards.put(c))
      }
      req.onsuccess = () => {
        req.result.close()
        resolve()
      }
      req.onerror = () => reject(req.error)
    })
    expect(await repo.listCards()).toHaveLength(12)
    expect(await repo.listTaps()).toEqual([])
    await repo.logTap({ cardId: 'c', boardId: 'b', lang: 'en', at: 1 })
    expect(await repo.listTaps()).toHaveLength(1)
  })
})
