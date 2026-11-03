import {
  COLUMN_CHOICES,
  DEFAULT_SETTINGS,
  LANGS,
  REPEAT_WAIT_CHOICES,
  SPEAK_ON_CHOICES,
  type Columns,
  type Lang,
  type RepeatWait,
  type SpeakOn,
  type Settings,
} from './types'

/** Before columns existed, parents chose a card size; each maps to the column count that looked closest. */
const COLUMNS_FROM_CARD_SIZE: Readonly<Record<string, Columns>> = { l: 2, m: 3, s: 4 }

function isColumns(value: unknown): value is Columns {
  return COLUMN_CHOICES.includes(value as Columns)
}

function pickColumns(stored: Record<string, unknown>): Columns {
  if (isColumns(stored.columns)) return stored.columns
  const migrated = typeof stored.cardSize === 'string' ? COLUMNS_FROM_CARD_SIZE[stored.cardSize] : undefined
  return migrated ?? DEFAULT_SETTINGS.columns
}

function pickRepeatWait(stored: Record<string, unknown>): RepeatWait {
  return REPEAT_WAIT_CHOICES.includes(stored.repeatWait as RepeatWait)
    ? (stored.repeatWait as RepeatWait)
    : DEFAULT_SETTINGS.repeatWait
}

function pickSpeakOn(stored: Record<string, unknown>): SpeakOn {
  return SPEAK_ON_CHOICES.includes(stored.speakOn as SpeakOn) ? (stored.speakOn as SpeakOn) : DEFAULT_SETTINGS.speakOn
}

/** Fills defaults and upgrades older stored settings (device storage or a backup file). */
export function normalizeSettings(stored: Record<string, unknown>): Settings {
  const { cardSize: _legacy, ...rest } = stored
  return {
    ...DEFAULT_SETTINGS,
    ...(rest as Partial<Settings>),
    columns: pickColumns(stored),
    repeatWait: pickRepeatWait(stored),
    speakOn: pickSpeakOn(stored),
    // Every card and string is looked up by these, so an unknown value (e.g. from an edited backup) would crash the board.
    language: LANGS.includes(stored.language as Lang) ? (stored.language as Lang) : DEFAULT_SETTINGS.language,
    childName: typeof stored.childName === 'string' ? stored.childName : DEFAULT_SETTINGS.childName,
  }
}
