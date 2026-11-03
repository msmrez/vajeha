import { describe, expect, test } from 'vitest'
import { normalizeSettings } from '../src/data/settings'
import { DEFAULT_SETTINGS } from '../src/data/types'

describe('settings normalisation', () => {
  test('new boards default to 3 columns', () => {
    expect(normalizeSettings({}).columns).toBe(3)
    expect(DEFAULT_SETTINGS.columns).toBe(3)
  })

  test('old card sizes map to a column count', () => {
    expect(normalizeSettings({ cardSize: 'l' }).columns).toBe(2)
    expect(normalizeSettings({ cardSize: 'm' }).columns).toBe(3)
    expect(normalizeSettings({ cardSize: 's' }).columns).toBe(4)
  })

  test('the old card size is dropped once migrated', () => {
    expect(normalizeSettings({ cardSize: 'l' })).not.toHaveProperty('cardSize')
  })

  test('a saved column count wins over an old card size', () => {
    expect(normalizeSettings({ cardSize: 'l', columns: 5 }).columns).toBe(5)
  })

  test('out-of-range or malformed column counts fall back safely', () => {
    expect(normalizeSettings({ columns: 9 }).columns).toBe(3)
    expect(normalizeSettings({ columns: 1 }).columns).toBe(3)
    expect(normalizeSettings({ columns: '4' }).columns).toBe(3)
    expect(normalizeSettings({ columns: 2.5 }).columns).toBe(3)
    expect(normalizeSettings({ cardSize: 'xl' }).columns).toBe(3)
  })

  test('other fields are kept and missing ones take defaults', () => {
    const s = normalizeSettings({ language: 'fa', childName: 'Sara' })
    expect(s.language).toBe('fa')
    expect(s.childName).toBe('Sara')
    expect(s.showLabels).toBe(true)
  })

  test('an unknown language or a non-text name falls back instead of breaking the board', () => {
    const s = normalizeSettings({ language: 'de', childName: 42, onboarded: true })
    expect(s.language).toBe(DEFAULT_SETTINGS.language)
    expect(s.childName).toBe('')
    expect(s.onboarded).toBe(true)
    expect(normalizeSettings({ language: 'en' }).language).toBe('en')
  })

  test('repeat wait defaults to off and only accepts the offered choices', () => {
    expect(normalizeSettings({}).repeatWait).toBe(0)
    expect(normalizeSettings({ repeatWait: 3 }).repeatWait).toBe(3)
    expect(normalizeSettings({ repeatWait: 2 }).repeatWait).toBe(0)
    expect(normalizeSettings({ repeatWait: '5' }).repeatWait).toBe(0)
  })

  test('cards speak on touch by default; older settings get it too, and only the two choices count', () => {
    expect(normalizeSettings({}).speakOn).toBe('press')
    expect(normalizeSettings({ speakOn: 'release' }).speakOn).toBe('release')
    expect(normalizeSettings({ speakOn: 'hover' }).speakOn).toBe('press')
  })
})
