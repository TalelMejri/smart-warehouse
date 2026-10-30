import { createI18n } from 'vue-i18n'
import en from './locales/en'
import fr from './locales/fr'
import ar from './locales/ar'
import { loadPref } from '@/services/storage'

export type AppLocale = 'en' | 'fr' | 'ar'
export const LOCALES: { code: AppLocale; label: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
]

const saved = loadPref<AppLocale>('locale', 'en')

export const i18n = createI18n({
  legacy: false,
  locale: LOCALES.some((l) => l.code === saved) ? saved : 'en',
  fallbackLocale: 'en',
  messages: { en, fr, ar },
  missingWarn: false,
  fallbackWarn: false,
})

export function applyDocumentLocale(code: AppLocale) {
  const def = LOCALES.find((l) => l.code === code) ?? LOCALES[0]
  document.documentElement.lang = def.code
  document.documentElement.dir = def.dir
}
