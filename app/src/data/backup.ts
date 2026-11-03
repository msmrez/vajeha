import * as repo from './repo'
import { base64ToBlob, blobToBase64 } from '../lib/blob'
import { type Board, type Card, type MediaRecord, type Settings, type TapEvent } from './types'
import { normalizeSettings } from './settings'

const FORMAT = 'vajeha-backup'
/** 2 added the usage log (`taps`); version 1 files restore with an empty log. */
const VERSION = 2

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
  readonly taps: TapEvent[]
}

export async function exportBackup(): Promise<Blob> {
  const [settings, boards, cards, media, taps] = await Promise.all([
    repo.loadSettings(),
    repo.listBoards(),
    repo.listCards(),
    repo.listMedia(),
    repo.listTaps(),
  ])
  const serialized = await Promise.all(
    media.map(async (m) => ({ id: m.id, kind: m.kind, mime: m.mime, createdAt: m.createdAt, data: await blobToBase64(m.blob) })),
  )
  const file: BackupFile = { format: FORMAT, version: VERSION, exportedAt: Date.now(), settings, boards, cards, media: serialized, taps }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const isOptionalId = (v: unknown) => v === undefined || v === null || typeof v === 'string'

/** The board reads these on every render, so a file missing them must not replace a working board. */
const isLocalized = (v: unknown) => isObject(v) && typeof v.label === 'string' && isOptionalId(v.audioId)

function isCard(v: unknown): v is Card {
  if (!isObject(v) || typeof v.id !== 'string' || typeof v.boardId !== 'string' || typeof v.order !== 'number') return false
  const content = v.content
  return isObject(content) && isLocalized(content.en) && isLocalized(content.fa) && isOptionalId(v.imageId)
}

function isBoard(v: unknown): v is Board {
  return isObject(v) && typeof v.id === 'string' && isObject(v.name) && typeof v.order === 'number'
}

function isTap(v: unknown): v is TapEvent {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    typeof v.cardId === 'string' &&
    typeof v.boardId === 'string' &&
    (v.lang === 'en' || v.lang === 'fa') &&
    typeof v.at === 'number'
  )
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
  // The usage log is a nice-to-have: a damaged entry is dropped rather than failing the restore.
  const taps = Array.isArray(raw.taps) ? raw.taps.filter(isTap) : []
  return {
    format: FORMAT,
    version: raw.version,
    exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : Date.now(),
    settings: { ...normalizeSettings(settings), onboarded: true },
    boards,
    cards,
    media,
    taps,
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
    taps: backup.taps,
  })
}
