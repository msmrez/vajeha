import { getDb } from './db'
import { newId } from '../lib/id'
import {
  DEFAULT_SETTINGS,
  type Board,
  type Card,
  type MediaKind,
  type MediaRecord,
  type Settings,
  type TapEvent,
} from './types'
import { normalizeSettings } from './settings'

const SETTINGS_KEY = 'app'

/* ---------- settings ---------- */

export async function loadSettings(): Promise<Settings> {
  const db = await getDb()
  const stored = await db.get('settings', SETTINGS_KEY)
  if (stored) return normalizeSettings(stored as unknown as Record<string, unknown>)
  // First launch: follow the device language.
  const prefersPersian = typeof navigator !== 'undefined' && /^fa\b/i.test(navigator.language ?? '')
  return { ...DEFAULT_SETTINGS, language: prefersPersian ? 'fa' : 'en' }
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const db = await getDb()
  await db.put('settings', settings, SETTINGS_KEY)
  return settings
}

/* ---------- boards ---------- */

export async function listBoards(): Promise<Board[]> {
  const db = await getDb()
  const boards = await db.getAll('boards')
  return boards.sort((a, b) => a.order - b.order)
}

export async function saveBoard(board: Board): Promise<Board> {
  const db = await getDb()
  await db.put('boards', board)
  return board
}

/** Deletes a board, its cards and every photo/recording those cards own. */
export async function deleteBoard(boardId: string): Promise<void> {
  const db = await getDb()
  const cards = await db.getAllFromIndex('cards', 'byBoard', boardId)
  const tapIds = (await Promise.all(cards.map((c) => db.getAllKeysFromIndex('taps', 'byCard', c.id)))).flat()
  const tx = db.transaction(['boards', 'cards', 'media', 'taps'], 'readwrite')
  await Promise.all([
    tx.objectStore('boards').delete(boardId),
    ...cards.map((c) => tx.objectStore('cards').delete(c.id)),
    ...cards.flatMap(mediaIdsOf).map((id) => tx.objectStore('media').delete(id)),
    ...tapIds.map((id) => tx.objectStore('taps').delete(id)),
  ])
  await tx.done
}

/* ---------- cards ---------- */

export async function listCards(): Promise<Card[]> {
  const db = await getDb()
  return db.getAll('cards')
}

export async function saveCards(cards: readonly Card[]): Promise<void> {
  if (cards.length === 0) return
  const db = await getDb()
  const tx = db.transaction('cards', 'readwrite')
  await Promise.all(cards.map((c) => tx.store.put(c)))
  await tx.done
}

/** Deletes a card with its photo, recordings and usage history. */
export async function deleteCard(card: Card): Promise<void> {
  const db = await getDb()
  const tapIds = await db.getAllKeysFromIndex('taps', 'byCard', card.id)
  const tx = db.transaction(['cards', 'media', 'taps'], 'readwrite')
  await Promise.all([
    tx.objectStore('cards').delete(card.id),
    ...mediaIdsOf(card).map((id) => tx.objectStore('media').delete(id)),
    ...tapIds.map((id) => tx.objectStore('taps').delete(id)),
  ])
  await tx.done
}

export function mediaIdsOf(card: Card): string[] {
  return [card.imageId, card.content.en.audioId, card.content.fa.audioId].filter(
    (id): id is string => typeof id === 'string',
  )
}

/* ---------- media (photos + recordings) ---------- */

export async function putMedia(kind: MediaKind, blob: Blob, id: string = newId()): Promise<MediaRecord> {
  const db = await getDb()
  const record: MediaRecord = { id, kind, blob, mime: blob.type, createdAt: Date.now() }
  await db.put('media', record)
  return record
}

export async function getMedia(id: string): Promise<MediaRecord | undefined> {
  const db = await getDb()
  return db.get('media', id)
}

export async function deleteMedia(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  const db = await getDb()
  const tx = db.transaction('media', 'readwrite')
  await Promise.all(ids.map((id) => tx.store.delete(id)))
  await tx.done
}

export async function listMedia(): Promise<MediaRecord[]> {
  const db = await getDb()
  return db.getAll('media')
}

/* ---------- usage log ---------- */

/** Taps older than this are dropped, so the log never grows without bound. */
export const TAP_RETENTION_MS = 400 * 24 * 60 * 60 * 1000

export async function logTap(tap: Omit<TapEvent, 'id'>): Promise<TapEvent> {
  const db = await getDb()
  const event: TapEvent = { id: newId(), ...tap }
  await db.put('taps', event)
  return event
}

/** Taps at or after `since` (all of them when omitted), oldest first. */
export async function listTaps(since?: number): Promise<TapEvent[]> {
  const db = await getDb()
  return since === undefined ? db.getAllFromIndex('taps', 'byAt') : db.getAllFromIndex('taps', 'byAt', IDBKeyRange.lowerBound(since))
}

export async function clearTaps(): Promise<void> {
  const db = await getDb()
  await db.clear('taps')
}

/** Drops taps older than the retention window; returns how many were removed. */
export async function pruneTaps(now: number = Date.now()): Promise<number> {
  const db = await getDb()
  const tx = db.transaction('taps', 'readwrite')
  let removed = 0
  let cursor = await tx.store.index('byAt').openCursor(IDBKeyRange.upperBound(now - TAP_RETENTION_MS, true))
  while (cursor) {
    await cursor.delete()
    removed++
    cursor = await cursor.continue()
  }
  await tx.done
  return removed
}

/** Replaces everything on the device with the given snapshot (used by backup restore). */
export async function replaceAll(snapshot: {
  settings: Settings
  boards: readonly Board[]
  cards: readonly Card[]
  media: readonly MediaRecord[]
  taps: readonly TapEvent[]
}): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['settings', 'boards', 'cards', 'media', 'taps'], 'readwrite')
  await Promise.all([
    tx.objectStore('boards').clear(),
    tx.objectStore('cards').clear(),
    tx.objectStore('media').clear(),
    tx.objectStore('taps').clear(),
  ])
  await Promise.all([
    tx.objectStore('settings').put(snapshot.settings, SETTINGS_KEY),
    ...snapshot.boards.map((b) => tx.objectStore('boards').put(b)),
    ...snapshot.cards.map((c) => tx.objectStore('cards').put(c)),
    ...snapshot.media.map((m) => tx.objectStore('media').put(m)),
    ...snapshot.taps.map((t) => tx.objectStore('taps').put(t)),
  ])
  await tx.done
}

/** Ask the browser to keep this data even under storage pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch (error) {
    console.warn('[vajeha] persistent storage request failed', error)
    return false
  }
}
