export type Lang = 'en' | 'fa'

export const LANGS: readonly Lang[] = ['en', 'fa'] as const

/** How many cards sit side by side on the child's board, on every device and orientation. */
export type Columns = 2 | 3 | 4 | 5

export const COLUMN_CHOICES: readonly Columns[] = [2, 3, 4, 5] as const

/** Seconds a card waits after speaking before the same card plays again (0 = no wait). */
export type RepeatWait = 0 | 1 | 3 | 5

export const REPEAT_WAIT_CHOICES: readonly RepeatWait[] = [0, 1, 3, 5] as const

/** When a card speaks: as soon as the finger lands (like a real button), or when it lifts (lets a board scroll). */
export type SpeakOn = 'press' | 'release'
export const SPEAK_ON_CHOICES: readonly SpeakOn[] = ['press', 'release'] as const

/** Text + recording for one language. The photo is shared across languages. */
export interface LocalizedContent {
  readonly label: string
  readonly audioId: string | null
  readonly audioDuration: number | null
}

/** Soft coloured tile with an emoji, used by starter cards until a real photo is added. */
export interface Placeholder {
  readonly emoji: string
  readonly tone: Tone
}

/**
 * How many grid cells a card spans each way: 1 = normal, 2 = big (2×2), 3 = biggest (3×3).
 * Never smaller than one cell, so every card stays comfortably tappable. Clamped to the column count.
 */
export type CardSize = 1 | 2 | 3

export const CARD_SIZES: readonly CardSize[] = [1, 2, 3] as const

export const DEFAULT_CARD_SIZE: CardSize = 1

export type Tone = 'saffron' | 'firouzeh' | 'rose' | 'pistachio' | 'lavender' | 'sky'

export interface Card {
  readonly id: string
  readonly boardId: string
  readonly order: number
  readonly imageId: string | null
  readonly placeholder: Placeholder | null
  readonly content: Readonly<Record<Lang, LocalizedContent>>
  readonly active: boolean
  /** Missing on cards saved before sizes existed; read it through `sizeOf`. */
  readonly size?: CardSize
  readonly createdAt: number
  readonly updatedAt: number
}

export function sizeOf(card: { readonly size?: CardSize }): CardSize {
  return CARD_SIZES.includes(card.size as CardSize) ? (card.size as CardSize) : DEFAULT_CARD_SIZE
}

/** Grid cells a card spans each way on a board with `columns` columns (a card never overflows a row). */
export function spanOf(card: { readonly size?: CardSize }, columns: Columns): CardSize {
  return Math.min(sizeOf(card), columns) as CardSize
}

/** One tap the child made on the board that spoke (ignored taps are never logged). Kept on the device only. */
export interface TapEvent {
  readonly id: string
  readonly cardId: string
  readonly boardId: string
  readonly lang: Lang
  readonly at: number
}

export interface Board {
  readonly id: string
  readonly name: Readonly<Record<Lang, string>>
  readonly order: number
  readonly createdAt: number
}

export interface Settings {
  readonly schemaVersion: number
  readonly language: Lang
  readonly onboarded: boolean
  readonly pinHash: string | null
  readonly pinSalt: string | null
  readonly childName: string
  readonly childPhotoId: string | null
  readonly columns: Columns
  readonly repeatWait: RepeatWait
  readonly speakOn: SpeakOn
  readonly showLabels: boolean
  /** Count the child's taps so parents can see which cards get used. */
  readonly usageLog: boolean
  readonly activeBoardId: string | null
}

export type MediaKind = 'image' | 'audio'

export interface MediaRecord {
  readonly id: string
  readonly kind: MediaKind
  readonly blob: Blob
  readonly mime: string
  readonly createdAt: number
}

export const SCHEMA_VERSION = 1

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: SCHEMA_VERSION,
  language: 'fa',
  onboarded: false,
  pinHash: null,
  pinSalt: null,
  childName: '',
  childPhotoId: null,
  columns: 3,
  repeatWait: 0,
  speakOn: 'press',
  showLabels: true,
  usageLog: true,
  activeBoardId: null,
}

export const emptyContent = (): LocalizedContent => ({ label: '', audioId: null, audioDuration: null })
