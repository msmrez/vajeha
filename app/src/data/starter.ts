import { newId } from '../lib/id'
import type { Board, Card, Placeholder, Tone } from './types'

interface StarterWord {
  readonly en: string
  readonly fa: string
  readonly emoji: string
  readonly tone: Tone
}

/** Former example words. New boards start empty; kept for test fixtures and for a setup started before that change. */
export const STARTER_WORDS: readonly StarterWord[] = [
  { en: 'Water', fa: 'آب', emoji: '💧', tone: 'sky' },
  { en: 'Food', fa: 'غذا', emoji: '🍲', tone: 'saffron' },
  { en: 'Bathroom', fa: 'دستشویی', emoji: '🚽', tone: 'lavender' },
  { en: 'Mom', fa: 'مامان', emoji: '👩', tone: 'rose' },
  { en: 'Dad', fa: 'بابا', emoji: '👨', tone: 'pistachio' },
  { en: 'Help', fa: 'کمک', emoji: '🙋', tone: 'firouzeh' },
  { en: 'Yes', fa: 'آره', emoji: '👍', tone: 'pistachio' },
  { en: 'No', fa: 'نه', emoji: '👎', tone: 'rose' },
  { en: 'Stop', fa: 'بسه', emoji: '✋', tone: 'saffron' },
  { en: 'More', fa: 'بیشتر', emoji: '➕', tone: 'sky' },
  { en: 'Outside', fa: 'بیرون', emoji: '🌳', tone: 'firouzeh' },
  { en: 'Play', fa: 'بازی', emoji: '🧸', tone: 'lavender' },
]

export function createFirstBoard(now: number): Board {
  return { id: newId(), name: { en: 'Home', fa: 'خانه' }, order: 0, createdAt: now }
}

export function createStarterCards(boardId: string, now: number): Card[] {
  return STARTER_WORDS.map((word, index) => {
    const placeholder: Placeholder = { emoji: word.emoji, tone: word.tone }
    return {
      id: newId(),
      boardId,
      order: index,
      imageId: null,
      placeholder,
      content: {
        en: { label: word.en, audioId: null, audioDuration: null },
        fa: { label: word.fa, audioId: null, audioDuration: null },
      },
      active: true,
      createdAt: now,
      updatedAt: now,
    }
  })
}
