import * as repo from './repo'
import { base64ToBlob, blobToBase64 } from '../lib/blob'
import { type Board, type Card, type MediaRecord, type Settings } from './types'
import { normalizeSettings } from './settings'

const FORMAT = 'vajeha-backup'
const VERSION = 1

interface SerializedMedia {
  readonly id: string
  readonly kind: MediaRecord['kind']
  readonly mime: string
  readonly createdAt: number
  readonly data: string
}

interface BackupFile {
  readonly format: typeof FORMAT
  readonly version: number
  readonly exportedAt: number
  readonly settings: Settings
  readonly boards: Board[]
  readonly cards: Card[]
  readonly media: SerializedMedia[]
}

export async function exportBackup(): Promise<Blob> {
  const [settings, boards, cards, media] = await Promise.all([
    repo.loadSettings(),
    repo.listBoards(),
    repo.listCards(),
    repo.listMedia(),
  ])
  const serialized = await Promise.all(
    media.map(async (m) => ({ id: m.id, kind: m.kind, mime: m.mime, createdAt: m.createdAt, data: await blobToBase64(m.blob) })),
  )
  const file: BackupFile = { format: FORMAT, version: VERSION, exportedAt: Date.now(), settings, boards, cards, media: serialized }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function isCard(v: unknown): v is Card {
  if (!isObject(v) || typeof v.id !== 'string' || typeof v.boardId !== 'string' || typeof v.order !== 'number') return false
  const content = v.content
  return isObject(content) && isObject(content.en) && isObject(content.fa)
}

function isBoard(v: unknown): v is Board {
  return isObject(v) && typeof v.id === 'string' && isObject(v.name) && typeof v.order === 'number'
}

function isMedia(v: unknown): v is SerializedMedia {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    (v.kind === 'image' || v.kind === 'audio') &&
    typeof v.mime === 'string' &&
    typeof v.data === 'string'
  )
}

/** Validates an untrusted backup file before anything on the device is touched. */
export function parseBackup(text: string): BackupFile {
  const raw: unknown = JSON.parse(text)
  if (!isObject(raw) || raw.format !== FORMAT || typeof raw.version !== 'number' || raw.version > VERSION) {
    throw new Error('Not a Vajeha backup')
  }
  const { boards, cards, media, settings } = raw
  if (!Array.isArray(boards) || !boards.every(isBoard)) throw new Error('Invalid boards')
  if (!Array.isArray(cards) || !cards.every(isCard)) throw new Error('Invalid cards')
  if (!Array.isArray(media) || !media.every(isMedia)) throw new Error('Invalid media')
  if (!isObject(settings)) throw new Error('Invalid settings')
  return {
    format: FORMAT,
    version: raw.version,
    exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : Date.now(),
    settings: { ...normalizeSettings(settings), onboarded: true },
    boards,
    cards,
    media,
  }
}

export async function importBackup(file: Blob): Promise<void> {
  const backup = parseBackup(await file.text())
  await repo.replaceAll({
    settings: backup.settings,
    boards: backup.boards,
    cards: backup.cards,
    media: backup.media.map((m) => ({
      id: m.id,
      kind: m.kind,
      mime: m.mime,
      createdAt: m.createdAt,
      blob: base64ToBlob(m.data, m.mime),
    })),
  })
}
