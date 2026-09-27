import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { Lang } from '../data/types'
import { STRINGS, type StringKey } from './strings'
import { dirOf, fillTemplate, localizeDigits } from './format'

interface I18n {
  readonly lang: Lang
  readonly dir: 'rtl' | 'ltr'
  readonly t: (key: StringKey, vars?: Readonly<Record<string, string>>) => string
  readonly num: (value: string | number) => string
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const value = useMemo<I18n>(
    () => ({
      lang,
      dir: dirOf(lang),
      t: (key, vars) => fillTemplate(STRINGS[lang][key], vars),
      num: (v) => localizeDigits(v, lang),
    }),
    [lang],
  )

  // The whole document flips direction — not just text alignment.
  useEffect(() => {
    const root = document.documentElement
    root.lang = lang
    root.dir = dirOf(lang)
    document.title = lang === 'fa' ? 'واژه‌ها' : 'Vajeha'
  }, [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
