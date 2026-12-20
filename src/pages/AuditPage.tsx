import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Download, FilterX, ChevronLeft, ChevronRight, ScrollText } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { EventType } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { dateOf } from '@/utils/date'
import { csvCell, saveFile } from '@/lib/download'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import { EVENT_ICON } from '@/components/trace/eventIcons'

const TYPES = Object.keys(EVENT_ICON) as EventType[]
const PER = 25
const EMPTY = { product: '', lot: '', type: '' as EventType | '', from: '', to: '', operator: '', status: '' }

export default function AuditPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const [params] = useSearchParams()
  const [filters, setFilters] = useState(() => ({ ...EMPTY, lot: params.get('lot') ?? '' }))
  const [page, setPage] = useState(1)

  const setFilter = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => {
    setFilters({ ...filters, [k]: v })
    setPage(1)
  }
  function clear() {
    setFilters(EMPTY)
    setPage(1)
  }

  const lot = filters.lot.trim().toUpperCase()
  const rows = [...wh.events].reverse().filter((e) => {
    if (filters.product && e.productId !== filters.product) return false
    if (lot && !(e.lotId === lot || e.lotId?.startsWith(lot + '.'))) return false
    if (filters.type && e.type !== filters.type) return false
    if (filters.operator && e.operatorId !== filters.operator) return false
    if (filters.status && e.status !== filters.status) return false
    const d = dateOf(e.ts)
    if (filters.from && d < filters.from) return false
    if (filters.to && d > filters.to) return false
    return true
  })
  const pages = Math.max(1, Math.ceil(rows.length / PER))
  const visible = rows.slice((page - 1) * PER, page * PER)

  function exportCsv() {
    const head = ['event_id', 'timestamp', 'operator', 'action', 'product_id', 'lot_id', 'from', 'to', 'quantity', 'previous_value', 'new_value', 'reason', 'reference', 'status']
    const lines = rows.map((e) =>
      [e.id, e.ts, e.operatorId, e.type, e.productId, e.lotId, e.from, e.to, e.quantity, e.previousValue, e.newValue, f.text(e.reason), e.reference, e.status].map(csvCell).join(','),
    )
    saveFile(new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' }), `smart-warehouse-audit-${wh.today}.csv`)
  }

  return (
    <>
      <PageHeader title={t('audit.title')} subtitle={t('audit.subtitle')}>
        <Button variant="secondary" disabled={!rows.length} onClick={exportCsv}>
          <Download className="size-4" /> {t('audit.export')}
        </Button>
      </PageHeader>

      <div className="panel mb-3 grid gap-2 p-3 sm:grid-cols-3 lg:grid-cols-7">
        <NativeSelect value={filters.product} onChange={(e) => setFilter('product', e.target.value)} aria-label={t('field.product')}>
          <NativeSelectOption value="">{t('audit.allProducts')}</NativeSelectOption>
          {wh.products.map((p) => (
            <NativeSelectOption key={p.id} value={p.id}>{p.id}</NativeSelectOption>
          ))}
        </NativeSelect>
        <Input value={filters.lot} onChange={(e) => setFilter('lot', e.target.value)} className="code uppercase" placeholder={t('field.lot')} aria-label={t('field.lot')} />
        <NativeSelect value={filters.type} onChange={(e) => setFilter('type', e.target.value as EventType | '')} aria-label={t('audit.type')}>
          <NativeSelectOption value="">{t('audit.allTypes')}</NativeSelectOption>
          {TYPES.map((ty) => (
            <NativeSelectOption key={ty} value={ty}>{t(`event.${ty}`)}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect value={filters.operator} onChange={(e) => setFilter('operator', e.target.value)} aria-label={t('common.operator')}>
          <NativeSelectOption value="">{t('audit.allOperators')}</NativeSelectOption>
          {[...new Set(wh.events.map((e) => e.operatorId))].sort().map((code) => (
            <NativeSelectOption key={code} value={code}>{code}</NativeSelectOption>
          ))}
        </NativeSelect>
        <Input value={filters.from} onChange={(e) => setFilter('from', e.target.value)} type="date" className="code" aria-label={t('audit.from')} title={t('audit.from')} />
        <Input value={filters.to} onChange={(e) => setFilter('to', e.target.value)} type="date" className="code" aria-label={t('audit.to')} title={t('audit.to')} />
        <div className="flex gap-2">
          <NativeSelect value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label={t('field.status')}>
            <NativeSelectOption value="">{t('common.all')}</NativeSelectOption>
            {['COMPLETED', 'WARNING', 'BLOCKED'].map((s) => (
              <NativeSelectOption key={s} value={s}>{t(`status.${s}`)}</NativeSelectOption>
            ))}
          </NativeSelect>
          <Button variant="ghost" className="px-2" title={t('common.clear')} aria-label={t('common.clear')} onClick={clear}>
            <FilterX className="size-4" />
          </Button>
        </div>
      </div>
      <p className="mb-2 flex items-center gap-2 text-[13px] text-ink-2">
        <ScrollText className="size-4 text-brand" />
        {t('audit.count', { n: rows.length, total: wh.events.length })} — {t('audit.why')}
      </p>

      <div className="panel overflow-x-auto">
        <table className="table min-w-[1180px] text-[13px]">
          <thead>
            <tr>
              <th>{t('audit.eventId')}</th>
              <th>{t('audit.timestamp')}</th>
              <th>{t('common.operator')}</th>
              <th>{t('audit.action')}</th>
              <th>{t('field.productId')}</th>
              <th>{t('field.lot')}</th>
              <th>{t('audit.fromTo')}</th>
              <th className="text-end">{t('field.quantity')}</th>
              <th>{t('audit.change')}</th>
              <th>{t('field.reason')}</th>
              <th>{t('field.status')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((e) => {
              const Icon = EVENT_ICON[e.type]
              return (
                <tr key={e.id}>
                  <td className="code text-[12px] text-ink-2">{e.id}</td>
                  <td className="code text-[12px] whitespace-nowrap">{f.dateTime(e.ts)}</td>
                  <td className="code text-[12px]">{e.operatorId}</td>
                  <td className="whitespace-nowrap">
                    <Icon className="me-1.5 inline size-3.5 text-ink-3" />
                    {t(`event.${e.type}`)}
                  </td>
                  <td>{e.productId && <Link to={`/products/${e.productId}`} className="code link text-[12px]">{e.productId}</Link>}</td>
                  <td>{e.lotId && <Link to={`/lots/${e.lotId}`} className="code link text-[12px]">{e.lotId}</Link>}</td>
                  <td className="code text-[12px] whitespace-nowrap text-ink-2">
                    {e.from ?? '—'} → {e.to ?? '—'}
                  </td>
                  <td className="num text-end">{e.quantity !== null ? f.num(e.quantity, 2) : ''}</td>
                  <td className="code text-[12px]">{e.previousValue || e.newValue ? `${e.previousValue ?? '—'} → ${e.newValue ?? '—'}` : ''}</td>
                  <td className="max-w-56 truncate text-[12.5px] text-ink-2" title={f.text(e.reason)}>
                    {f.text(e.reason)}
                    {e.reference && <span className="code ms-1 text-ink-3">{e.reference}</span>}
                  </td>
                  <td>
                    <StatusBadge kind="event" value={e.status} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <EmptyState title={t('common.noResults')} />}
        {pages > 1 && (
          <div className="flex items-center justify-end gap-2 border-t border-line px-3 py-2 text-[13px]">
            <Button variant="ghost" size="sm" disabled={page === 1} aria-label={t('common.previous')} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="size-4 rtl:rotate-180" />
            </Button>
            <span className="num">
              {page} / {pages}
            </span>
            <Button variant="ghost" size="sm" disabled={page === pages} aria-label={t('common.next')} onClick={() => setPage(page + 1)}>
              <ChevronRight className="size-4 rtl:rotate-180" />
            </Button>
          </div>
        )}
      </div>
    </>
  )
}
