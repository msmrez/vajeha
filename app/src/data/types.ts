export type Lang = 'en' | 'fa'

export const LANGS: readonly Lang[] = ['en', 'fa'] as const

/** How many cards sit side by side on the child's board, on every device and orientation. */
export type Columns = 2 | 3 | 4 | 5

export const COLUMN_CHOICES: readonly Columns[] = [2, 3, 4, 5] as const

/** Seconds a card waits after speaking before the same card plays again (0 = no wait). */
export type RepeatWait = 0 | 1 | 3 | 5

export const REPEAT_WAIT_CHOICES: readonly RepeatWait[] = [0, 1, 3, 5] as const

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

export type Tone = 'saffron' | 'firouzeh' | 'rose' | 'pistachio' | 'lavender' | 'sky'

export interface Card {
  readonly id: string
  readonly boardId: string
  readonly order: number
  readonly imageId: string | null
  readonly placeholder: Placeholder | null
  readonly content: Readonly<Record<Lang, LocalizedContent>>
  readonly active: boolean
  readonly createdAt: number
  readonly updatedAt: number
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
  readonly showLabels: boolean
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
  language: 'en',
  onboarded: false,
  pinHash: null,
  pinSalt: null,
  childName: '',
  childPhotoId: null,
  columns: 3,
  repeatWait: 0,
  showLabels: true,
  activeBoardId: null,
}

export const emptyContent = (): LocalizedContent => ({ label: '', audioId: null, audioDuration: null })
