/**
 * Lightweight i18n: three locales, `{param}` interpolation, English fallback and the key
 * itself when a message is missing. The active locale lives in a Zustand store so every
 * component using `useI18n()` re-renders on a language switch.
 */
import { useCallback } from 'react'
import { create } from 'zustand'
import en from './locales/en'
import fr from './locales/fr'
import ar from './locales/ar'
import { loadPref, savePref } from '@/services/storage'

export type AppLocale = 'en' | 'fr' | 'ar'
export const LOCALES: { code: AppLocale; label: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
]

type Messages = { [key: string]: string | Messages }
const MESSAGES: Record<AppLocale, Messages> = { en, fr, ar }

export type TParams = Record<string, string | number | null | undefined>
export type TFunction = (key: string, params?: TParams) => string

function lookup(messages: Messages, key: string): string | undefined {
  let cur: string | Messages | undefined = messages
  for (const part of key.split('.')) {
    if (typeof cur !== 'object' || cur === null) return undefined
    cur = cur[part]
  }
  return typeof cur === 'string' ? cur : undefined
}

export function translate(locale: AppLocale, key: string, params?: TParams): string {
  const msg = lookup(MESSAGES[locale], key) ?? lookup(MESSAGES.en, key)
  if (msg === undefined) return key
  if (!params) return msg
  return msg.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name] ?? '') : m))
}

const saved = loadPref<AppLocale>('locale', 'en')

interface LocaleState {
  locale: AppLocale
  setLocale: (l: AppLocale) => void
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: LOCALES.some((l) => l.code === saved) ? saved : 'en',
  setLocale: (locale) => {
    applyDocumentLocale(locale)
    savePref('locale', locale)
    set({ locale })
  },
}))

/** Translate outside React (stores, services). */
export const t: TFunction = (key, params) => translate(useLocaleStore.getState().locale, key, params)

export function useI18n() {
  const locale = useLocaleStore((s) => s.locale)
  const setLocale = useLocaleStore((s) => s.setLocale)
  const tr = useCallback<TFunction>((key, params) => translate(locale, key, params), [locale])
  return { t: tr, locale, setLocale }
}

export function applyDocumentLocale(code: AppLocale) {
  const def = LOCALES.find((l) => l.code === code) ?? LOCALES[0]
  document.documentElement.lang = def.code
  document.documentElement.dir = def.dir
}
