import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { Search, Package, Boxes, MapPin } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useUiStore } from '@/stores/ui'
import { useWarehouseStore } from '@/stores/warehouse'
import { SHELVES } from '@/data/layout'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { StatusBadge } from '@/components/ui/StatusBadge'

interface Hit {
  kind: 'product' | 'lot' | 'shelf'
  id: string
  title: string
  sub: string
  qc?: string
  to: string
}
const ICON = { product: Boxes, lot: Package, shelf: MapPin }

export function GlobalSearch() {
  const { t } = useI18n()
  const open = useUiStore((s) => s.searchOpen)
  const setOpen = useUiStore((s) => s.setSearchOpen)
  const wh = useWarehouseStore()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase()
    if (!s) return []
    const out: Hit[] = []
    for (const p of wh.products) if (p.id.toLowerCase().includes(s) || p.name.toLowerCase().includes(s)) out.push({ kind: 'product', id: p.id, title: p.name, sub: p.id, to: `/products/${p.id}` })
    for (const l of wh.lots) {
      const p = wh.product(l.productId)
      if (l.id.toLowerCase().includes(s) || (p && p.name.toLowerCase().includes(s) && l.stockStatus === 'IN_STOCK'))
        out.push({ kind: 'lot', id: l.id, title: p?.name ?? l.productId, sub: wh.location(l) ?? t('common.noLocation'), qc: l.qcStatus, to: `/lots/${l.id}` })
    }
    for (const sh of SHELVES) if (sh.id.toLowerCase().includes(s)) out.push({ kind: 'shelf', id: sh.id, title: t(`zone.${sh.zone}`), sub: sh.id, to: `/map?focus=${sh.id}` })
    return out.slice(0, 12)
  }, [q, wh, t])

  useEffect(() => {
    if (open) setQ('')
  }, [open])

  function go(h?: Hit) {
    if (!h) return
    setOpen(false)
    navigate(h.to)
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') (setActive(Math.min(active + 1, hits.length - 1)), e.preventDefault())
    else if (e.key === 'ArrowUp') (setActive(Math.max(active - 1, 0)), e.preventDefault())
    else if (e.key === 'Enter') go(hits[active])
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent aria-describedby={undefined} className="z-[66] max-w-xl sm:top-[10vh] sm:translate-y-0">
        <DialogTitle className="sr-only">{t('search.open')}</DialogTitle>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-5 text-ink-3" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
            }}
            className="h-14 flex-1 bg-transparent text-[15px] outline-none"
            placeholder={t('search.placeholder')}
            onKeyDown={onKey}
          />
          <span className="kbd">Esc</span>
        </div>
        <ul className="max-h-[55vh] overflow-y-auto py-1">
          {hits.map((h, i) => {
            const Icon = ICON[h.kind]
            return (
              <li key={h.kind + h.id}>
                <button
                  className={cn('flex w-full items-center gap-3 px-4 py-2.5 text-start', i === active ? 'bg-brand-50' : 'hover:bg-canvas')}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(h)}
                >
                  <Icon className="size-4 shrink-0 text-ink-3" />
                  <span className="code w-28 shrink-0 text-[13px] font-medium">{h.id}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{h.title}</span>
                  {h.qc && <StatusBadge kind="qc" value={h.qc} />}
                  <span className="code shrink-0 text-[12px] text-ink-3 max-sm:hidden">{h.kind === 'lot' ? h.sub : ''}</span>
                </button>
              </li>
            )
          })}
        </ul>
        {q && !hits.length && <p className="px-4 py-6 text-center text-sm text-ink-2">{t('search.none', { q })}</p>}
        {!q && <p className="px-4 py-4 text-[13px] text-ink-3">{t('search.help')}</p>}
      </DialogContent>
    </Dialog>
  )
}
