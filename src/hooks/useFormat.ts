/** Display helpers that depend on the active language. */
import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { fmtDate, fmtDateTime } from '@/utils/date'
import type { Product } from '@/models/types'

export function useFormat() {
  const { t, locale } = useI18n()
  return useMemo(() => {
    const nf = (max = 1) => new Intl.NumberFormat(locale === 'ar' ? 'ar-TN-u-nu-latn' : locale, { maximumFractionDigits: max })
    const num = (v: number | null | undefined, max = 1) => (v === null || v === undefined || Number.isNaN(v) ? '—' : nf(max).format(v))
    const qty = (v: number | null | undefined, p?: Pick<Product, 'unit'> | string) => {
      const unit = typeof p === 'string' ? p : p?.unit
      return `${num(v, 2)} ${unit ? t(`unit.${unit}`) : ''}`.trim()
    }
    const pct = (v: number | null | undefined, max = 1) => (v === null || v === undefined ? '—' : `${num(v, max)} %`)
    /** Reasons and notes starting with § are translatable codes from the system ("§code | free note" keeps a note). */
    const text = (v: string | null | undefined) => {
      if (!v) return ''
      if (v.startsWith('§')) {
        const [code, ...note] = v.slice(1).split(' | ')
        return note.length ? `${t(`sys.${code}`)} — ${note.join(' | ')}` : t(`sys.${code}`)
      }
      if (/^[A-Z_]+(,[A-Z_]+)*$/.test(v)) return v.split(',').map((c) => t(`block.${c}`)).join(' · ')
      return v
    }
    return { num, qty, pct, text, date: fmtDate, dateTime: fmtDateTime }
  }, [t, locale])
}
