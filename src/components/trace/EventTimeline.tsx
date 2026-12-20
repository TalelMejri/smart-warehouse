import { ArrowRight } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { WarehouseEvent } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { cn } from '@/lib/utils'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EVENT_ICON, EVENT_TONE } from './eventIcons'

const EXTERNAL_PLACES = ['SUPPLIER', 'PRODUCTION-LINE', 'CUSTOMER', 'DISPOSAL', 'PCK']
const VALUE_TYPES = ['QC_DECISION', 'EXPIRY_FLAG', 'ADJUSTMENT', 'CYCLE_COUNT', 'FIFO_OVERRIDE']

export function EventTimeline({ events, focusLot, compact }: { events: WarehouseEvent[]; focusLot?: string; compact?: boolean }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const place = (v: string | null) => (!v ? '—' : EXTERNAL_PLACES.includes(v) ? t(`place.${v}`) : v)
  const showValues = (e: WarehouseEvent) => VALUE_TYPES.includes(e.type)

  return (
    <ol className="relative">
      {events.map((e, i) => {
        const Icon = EVENT_ICON[e.type]
        return (
          <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < events.length - 1 && <span className="absolute start-[15px] top-8 bottom-0 w-px bg-line-strong" aria-hidden="true" />}
            <span className={cn('relative z-[1] flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface', EVENT_TONE[e.type])}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[14px] font-semibold">{t(`event.${e.type}`)}</span>
                <StatusBadge kind="event" value={e.status} />
                {e.lotId && e.lotId !== focusLot && <span className="code chip bg-canvas text-ink-2">{e.lotId}</span>}
                <span className="code ms-auto text-[12px] text-ink-3">{f.dateTime(e.ts)}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-ink-2">
                <span className="code">{place(e.from)}</span>
                <ArrowRight className="size-3.5 text-ink-3 rtl:rotate-180" />
                <span className="code">{place(e.to)}</span>
                {e.quantity !== null && (
                  <>
                    <span className="text-ink-3">·</span>
                    <span className="num">{f.qty(e.quantity, wh.product(e.productId)?.unit)}</span>
                  </>
                )}
                <span className="text-ink-3">·</span>
                <span>
                  {t('common.by')} <span className="code">{e.operatorId}</span>
                </span>
              </div>
              {!compact && (showValues(e) || e.reason || e.reference) && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-ink-3">
                  {showValues(e) && (e.previousValue || e.newValue) && (
                    <span>
                      <span className="code">{e.previousValue ?? '—'}</span> → <span className="code text-ink-2">{e.newValue}</span>
                    </span>
                  )}
                  {e.reason && <span>{f.text(e.reason)}</span>}
                  {e.reference && <span className="code">{e.reference}</span>}
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
