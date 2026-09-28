import { describe, expect, test } from 'vitest'
import { draftFromCard, isDraftDirty, isDraftSavable, planSave } from '../src/data/draft'
import { createStarterCards } from '../src/data/starter'
import type { Card } from '../src/data/types'

const blob = (s: string) => new Blob([s], { type: 'audio/webm' })

describe('card drafts', () => {
  test('a card needs its word in the app language: Persian in Persian, English in English', () => {
    const empty = draftFromCard(null, 'b1')
    expect(isDraftSavable(empty, 'fa')).toBe(false)
    const withPhoto = { ...empty, newImage: new Blob(['img'], { type: 'image/jpeg' }) }
    expect(isDraftSavable(withPhoto, 'fa')).toBe(false)
    const persian = { ...empty, content: { ...empty.content, fa: { ...empty.content.fa, label: 'آب' } } }
    expect(isDraftSavable(persian, 'fa')).toBe(true)
    expect(isDraftSavable(persian, 'en')).toBe(false)
    const blank = { ...empty, content: { ...empty.content, en: { ...empty.content.en, label: '   ' } } }
    expect(isDraftSavable(blank, 'en')).toBe(false)
  })

  test('an existing card with a word in the other language can still be saved', () => {
    const englishOnly: Card = {
      ...createStarterCards('b1', 1)[0],
      content: { en: { label: 'TV', audioId: null, audioDuration: null }, fa: { label: '', audioId: null, audioDuration: null } },
    }
    expect(isDraftSavable(draftFromCard(englishOnly, 'b1'), 'fa')).toBe(true)
    const wordless: Card = {
      ...englishOnly,
      content: { en: { ...englishOnly.content.en, label: '' }, fa: englishOnly.content.fa },
    }
    expect(isDraftSavable(draftFromCard(wordless, 'b1'), 'fa')).toBe(false)
  })

  test('one card holds both languages — never two copies', () => {
    const d = draftFromCard(null, 'b1')
    const draft = {
      ...d,
      newImage: new Blob(['img'], { type: 'image/jpeg' }),
      content: {
        en: { ...d.content.en, label: ' Water ', newAudio: { blob: blob('en'), duration: 1.2 } },
        fa: { ...d.content.fa, label: 'آب', newAudio: { blob: blob('fa'), duration: 1.5 } },
      },
    }
    const plan = planSave(draft, 3, 10)
    expect(plan.card.order).toBe(3)
    expect(plan.card.content.en.label).toBe('Water')
    expect(plan.card.content.fa.label).toBe('آب')
    expect(plan.writes.map((w) => w.kind).sort()).toEqual(['audio', 'audio', 'image'])
    expect(plan.card.content.en.audioId).not.toBe(plan.card.content.fa.audioId)
    expect(plan.deletes).toEqual([])
  })

  test('replacing one language keeps the other and deletes only the old take', () => {
    const base: Card = {
      ...createStarterCards('b1', 1)[0],
      imageId: 'img1',
      placeholder: null,
      content: {
        en: { label: 'Water', audioId: 'en1', audioDuration: 1 },
        fa: { label: 'آب', audioId: 'fa1', audioDuration: 1 },
      },
    }
    const d = draftFromCard(base, 'b1')
    const draft = { ...d, content: { ...d.content, fa: { ...d.content.fa, newAudio: { blob: blob('x'), duration: 2 } } } }
    const plan = planSave(draft, 0, 20)
    expect(plan.card.id).toBe(base.id)
    expect(plan.card.order).toBe(base.order)
    expect(plan.card.content.en.audioId).toBe('en1')
    expect(plan.deletes).toEqual(['fa1'])
    expect(plan.card.content.fa.audioDuration).toBe(2)
  })

  test('a real photo replaces the example tile', () => {
    const starter = createStarterCards('b1', 1)[0]
    const d = draftFromCard(starter, 'b1')
    const plan = planSave({ ...d, newImage: new Blob(['i']) }, 0, 5)
    expect(plan.card.placeholder).toBeNull()
    expect(plan.card.imageId).toBeTruthy()
  })

  test('removing a recording deletes it', () => {
    const base: Card = {
      ...createStarterCards('b1', 1)[0],
      content: { en: { label: 'Yes', audioId: 'a', audioDuration: 1 }, fa: { label: 'بله', audioId: null, audioDuration: null } },
    }
    const d = draftFromCard(base, 'b1')
    const plan = planSave({ ...d, content: { ...d.content, en: { ...d.content.en, audioId: null } } }, 0, 1)
    expect(plan.deletes).toEqual(['a'])
    expect(plan.card.content.en.audioDuration).toBeNull()
  })

  test('dirty tracking', () => {
    const d = draftFromCard(createStarterCards('b1', 1)[0], 'b1')
    expect(isDraftDirty(d)).toBe(false)
    expect(isDraftDirty({ ...d, active: false })).toBe(true)
  })
})
