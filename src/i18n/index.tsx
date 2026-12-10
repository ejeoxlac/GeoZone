import { useCallback, useEffect } from 'react'
import { useAppStore } from '../store'
import { en, type TranslationKey } from './en'
import { es } from './es'
import { pt } from './pt'
import type { Language } from './types'

export type { Language } from './types'

type Dictionary = { [Key in TranslationKey]: string }

const dictionaries = { en, es, pt } satisfies Record<Language, Dictionary>

export function useI18n() {
  const { state, dispatch } = useAppStore()
  const { language } = state
  const t = useCallback((key: TranslationKey) => dictionaries[language][key], [language])
  const setLanguage = useCallback(
    (nextLanguage: Language) =>
      dispatch({ type: 'set-language', language: nextLanguage }),
    [dispatch],
  )

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t('app.title')
  }, [language, t])

  return { language, setLanguage, t }
}
