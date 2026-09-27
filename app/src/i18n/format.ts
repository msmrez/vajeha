import type { Lang } from '../data/types'

export const dirOf = (lang: Lang): 'rtl' | 'ltr' => (lang === 'fa' ? 'rtl' : 'ltr')

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

/** Western → Persian digits for Persian UI; unchanged for English. */
export function localizeDigits(value: string | number, lang: Lang): string {
  const text = String(value)
  return lang === 'fa' ? text.replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]) : text
}

/** Seconds → "0:07" (or "۰:۰۷"). */
export function formatDuration(seconds: number, lang: Lang): string {
  const total = Math.max(0, Math.floor(seconds))
  const text = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
  return localizeDigits(text, lang)
}

/** Normalizes any Persian/Arabic-Indic digits typed by the parent back to 0-9. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
}

/** Replaces {name}-style placeholders; values are wrapped in bidi isolates so a Latin name can't reorder Persian text. */
export function fillTemplate(template: string, vars?: Readonly<Record<string, string>>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? `\u2068${vars[k]}\u2069` : m))
}
