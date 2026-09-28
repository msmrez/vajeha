import { describe, expect, test } from 'vitest'
import { STRINGS } from '../src/i18n/strings'
import { dirOf, formatDuration, localizeDigits, toLatinDigits } from '../src/i18n/format'

describe('bilingual strings', () => {
  test('Persian has every English key and no empty strings', () => {
    expect(Object.keys(STRINGS.fa).sort()).toEqual(Object.keys(STRINGS.en).sort())
    for (const [key, value] of Object.entries(STRINGS.fa)) expect(value.trim(), key).not.toBe('')
  })

  test('Persian UI strings are written in Persian script', () => {
    const allowedLatin = new Set(['labelPlaceholderEn', 'recordHintEn', 'newBoardEn'])
    const latinOnly = Object.entries(STRINGS.fa).filter(
      ([key, value]) => !allowedLatin.has(key) && !/[؀-ۿ]/.test(value),
    )
    expect(latinOnly).toEqual([])
  })

  test('uses the zero-width non-joiner in compound Persian words', () => {
    expect(STRINGS.fa.appName).toBe('واژه‌ها')
    expect(STRINGS.fa.onbThingsTitle).toContain('می‌کند')
  })

  test('Persian follows the Academy spelling rules the copy was reviewed against', () => {
    const all = Object.values(STRINGS.fa).join('\n')
    expect(all).not.toMatch(/[\u064A\u0643]/) // Arabic yeh/kaf instead of Persian ی/ک
    expect(all).not.toMatch(/جابجا|اینکه|آنها/) // جابه‌جا، این‌که، آن‌ها
    expect(all).not.toMatch(/(^|\s)(ن?می) /) // «می» always joined with a half-space
    expect(all).not.toMatch(/\S (ها|های)(\s|$)/) // plural «ها» never after a full space
    expect(all).not.toMatch(/تازه/) // «جدید» is the one word for "new"
  })

  test('direction follows language', () => {
    expect(dirOf('fa')).toBe('rtl')
    expect(dirOf('en')).toBe('ltr')
  })

  test('digits are localized for Persian and normalized back', () => {
    expect(localizeDigits(2024, 'fa')).toBe('۲۰۲۴')
    expect(localizeDigits(2024, 'en')).toBe('2024')
    expect(formatDuration(7.9, 'fa')).toBe('۰:۰۷')
    expect(formatDuration(65, 'en')).toBe('1:05')
    expect(toLatinDigits('۱۲۳٤')).toBe('1234')
  })
})
