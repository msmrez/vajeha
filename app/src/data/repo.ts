import { getDb } from './db'
import { newId } from '../lib/id'
import {
  DEFAULT_SETTINGS,
  type Board,
  type Card,
  type MediaKind,
  type MediaRecord,
  type Settings,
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
  const tx = db.transaction(['boards', 'cards', 'media'], 'readwrite')
  await Promise.all([
    tx.objectStore('boards').delete(boardId),
    ...cards.map((c) => tx.objectStore('cards').delete(c.id)),
    ...cards.flatMap(mediaIdsOf).map((id) => tx.objectStore('media').delete(id)),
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

export async function deleteCard(card: Card): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['cards', 'media'], 'readwrite')
  await Promise.all([
    tx.objectStore('cards').delete(card.id),
    ...mediaIdsOf(card).map((id) => tx.objectStore('media').delete(id)),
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

/** Replaces everything on the device with the given snapshot (used by backup restore). */
export async function replaceAll(snapshot: {
  settings: Settings
  boards: readonly Board[]
  cards: readonly Card[]
  media: readonly MediaRecord[]
}): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['settings', 'boards', 'cards', 'media'], 'readwrite')
  await Promise.all([
    tx.objectStore('boards').clear(),
    tx.objectStore('cards').clear(),
    tx.objectStore('media').clear(),
  ])
  await Promise.all([
    tx.objectStore('settings').put(snapshot.settings, SETTINGS_KEY),
    ...snapshot.boards.map((b) => tx.objectStore('boards').put(b)),
    ...snapshot.cards.map((c) => tx.objectStore('cards').put(c)),
    ...snapshot.media.map((m) => tx.objectStore('media').put(m)),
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
