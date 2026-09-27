import type { Card, Lang } from './types'

export interface DisplayLabel {
  readonly text: string
  readonly lang: Lang
  /** True when the current language has no label and the other language's label is shown instead. */
  readonly isFallback: boolean
}

export const otherLang = (lang: Lang): Lang => (lang === 'fa' ? 'en' : 'fa')

/** The label to show for a card: the current language, else the other one — never nothing if a label exists. */
export function displayLabel(content: Card['content'], lang: Lang): DisplayLabel {
  const own = content[lang].label.trim()
  if (own) return { text: own, lang, isFallback: false }
  const other = otherLang(lang)
  const fallback = content[other].label.trim()
  return { text: fallback, lang: other, isFallback: fallback.length > 0 }
}
