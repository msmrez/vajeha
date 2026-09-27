import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Board, Card, MediaRecord, Settings, TapEvent } from './types'

interface VajehaDB extends DBSchema {
  settings: { key: string; value: Settings }
  boards: { key: string; value: Board }
  cards: { key: string; value: Card; indexes: { byBoard: string } }
  media: { key: string; value: MediaRecord }
  taps: { key: string; value: TapEvent; indexes: { byAt: number; byCard: string } }
}

export type Database = IDBPDatabase<VajehaDB>

const DB_NAME = 'vajeha'
const DB_VERSION = 2

let dbPromise: Promise<Database> | null = null

export function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = openDB<VajehaDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('settings')
          db.createObjectStore('boards', { keyPath: 'id' })
          const cards = db.createObjectStore('cards', { keyPath: 'id' })
          cards.createIndex('byBoard', 'boardId')
          db.createObjectStore('media', { keyPath: 'id' })
        }
        if (oldVersion < 2) {
          const taps = db.createObjectStore('taps', { keyPath: 'id' })
          taps.createIndex('byAt', 'at')
          taps.createIndex('byCard', 'cardId')
        }
      },
      // A newer version in another tab wants to upgrade storage: step aside so it isn't blocked.
      // The next read here reopens the database.
      blocking(_current, _next, event) {
        ;(event.target as IDBDatabase).close()
        dbPromise = null
      },
      terminated() {
        dbPromise = null
      },
    })
    // A failed open (e.g. storage briefly unavailable) must not be cached forever.
    dbPromise.catch(() => {
      dbPromise = null
    })
  }
  return dbPromise
}

/** Test helper: forget the cached connection so a fresh fake DB can be used. */
export async function resetDbForTests(): Promise<void> {
  if (dbPromise) (await dbPromise).close()
  dbPromise = null
}
