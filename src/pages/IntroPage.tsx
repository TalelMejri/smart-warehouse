import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Database, WifiOff } from 'lucide-react'
import { useI18n } from '@/i18n'
import { ERP_LOCATIONS, INTRO_PHOTOS, INTRO_UI, erpLocationFor } from '@/content/intro'
import { useWarehouseStore } from '@/stores/warehouse'
import { VISIT_LOGO } from '@/content/visit'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import './IntroPage.css'

const BOOT = 1600
const PHOTO = 2600
const ERP = 7000
const LAUNCH = 1800
const T_PHOTOS = BOOT
const T_ERP = T_PHOTOS + PHOTO * INTRO_PHOTOS.length
const T_LAUNCH = T_ERP + ERP
const TOTAL = T_LAUNCH + LAUNCH
const base = import.meta.env.BASE_URL

export default function IntroPage() {
  const { locale } = useI18n()
  const navigate = useNavigate()
  const wh = useWarehouseStore()
  const ui = (k: string) => INTRO_UI[k][locale]

  /** Product names per ERP location, from the demo stock (zone level). */
  const productsAt = useMemo(() => {
    const out: Record<string, string[]> = {}
    for (const l of wh.onHand) {
      if (!l.shelfId) continue
      const name = wh.productMap[l.productId]?.name
      if (!name) continue
      const code = erpLocationFor(l.shelfId.split('-')[0], l.qcStatus)
      const list = (out[code] ??= [])
      if (!list.includes(name)) list.push(name)
    }
    return out
  }, [wh])

  const [elapsed, setElapsed] = useState(0)
  const enter = () => navigate('/overview', { replace: true })

  useEffect(() => {
    const t0 = performance.now()
    const timer = window.setInterval(() => setElapsed(performance.now() - t0), 50)
    return () => clearInterval(timer)
  }, [])
  const finished = elapsed >= TOTAL
  useEffect(() => {
    if (finished) navigate('/overview', { replace: true })
  }, [finished, navigate])

  const stage = elapsed < T_PHOTOS ? 'boot' : elapsed < T_ERP ? 'photos' : elapsed < T_LAUNCH ? 'erp' : 'launch'
  const photoIndex = Math.max(0, Math.min(INTRO_PHOTOS.length - 1, Math.floor((elapsed - T_PHOTOS) / PHOTO)))
  const pct = Math.min(100, (elapsed / TOTAL) * 100)
  const stageClass = 'animate-in fade-in-0 duration-500'

  return (
    <div className="relative min-h-dvh overflow-hidden bg-forest text-white" dir="auto">
      {/* progress */}
      <div className="fixed inset-x-0 top-0 z-30 h-1.5 bg-white/10">
        <div className="h-full bg-green transition-[width] duration-100 ease-linear" style={{ width: pct + '%' }} />
      </div>

      {/* controls */}
      <div className="fixed inset-x-0 top-3 z-30 flex items-center gap-3 px-4 sm:px-6">
        <img src={VISIT_LOGO} alt="Derbigum Africa" className="size-9 rounded-sm bg-white p-0.5" />
        <span className="text-[13px] font-semibold tracking-wide">SMART WAREHOUSE</span>
        <Button size="sm" className="ms-auto border-white/30 bg-transparent text-white hover:bg-white/10" onClick={enter}>
          {ui('skip')}
          <ArrowRight className="size-4 rtl:rotate-180" />
        </Button>
      </div>

      {stage === 'boot' && (
        <div key="boot" className={cn('flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center', stageClass)}>
          <img src={VISIT_LOGO} alt="Derbigum Africa" className="size-36 rounded-xl bg-white p-3 shadow-2xl" />
          <h1 className="text-[28px] font-semibold tracking-tight sm:text-[36px]">{ui('boot')}</h1>
          <p className="text-[16px] text-white/75">{ui('bootSub')}</p>
          <div className="flex gap-1.5" aria-hidden="true">
            {[1, 2, 3].map((i) => (
              <span key={i} className="size-2.5 animate-pulse rounded-full bg-green" style={{ animationDelay: i * 0.18 + 's' }} />
            ))}
          </div>
        </div>
      )}

      {stage === 'photos' && (
        <div key="photos" className={cn('relative min-h-dvh', stageClass)}>
          {INTRO_PHOTOS.map((p, i) => (
            <div key={p.id} className={cn('absolute inset-0 transition-opacity duration-800', i === photoIndex ? 'opacity-100' : 'opacity-0')} aria-hidden={i !== photoIndex}>
              <img src={base + p.src} alt={ui('photosTitle')} className="kenburns size-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/50 to-forest/20" />
            </div>
          ))}
          <div className="relative z-10 flex min-h-dvh flex-col justify-end gap-3 px-6 pt-20 pb-16 sm:px-12">
            <p className="text-[13px] font-semibold tracking-widest text-green-100 uppercase">{ui('photosTitle')}</p>
            <div key={photoIndex} className="max-w-2xl animate-in fade-in-0 slide-in-from-bottom-3 duration-500">
              <span className={cn('mb-2 inline-block rounded-xs px-2 py-0.5 text-[12px] font-semibold', photoIndex ? 'bg-crit' : 'bg-white/20')}>{INTRO_PHOTOS[photoIndex].tag[locale]}</span>
              <p className="text-[22px] leading-snug font-medium sm:text-[28px]">{INTRO_PHOTOS[photoIndex].line[locale]}</p>
            </div>
            <div className="mt-2 flex gap-2">
              {INTRO_PHOTOS.map((p, i) => (
                <span key={p.id} className={cn('h-1 w-10 rounded-full transition-colors', i <= photoIndex ? 'bg-white' : 'bg-white/25')} />
              ))}
            </div>
          </div>
        </div>
      )}

      {stage === 'erp' && (
        <div key="erp" className={cn('mx-auto flex min-h-dvh max-w-[1000px] flex-col justify-center gap-4 px-4 pt-20 pb-10 sm:px-6', stageClass)}>
          <div>
            <p className="flex items-center gap-2 text-[13px] font-semibold tracking-widest text-green-100 uppercase">
              <Database className="size-4" />
              {ui('erpTitle')}
            </p>
            <p className="mt-1 max-w-3xl text-[15px] text-white/80">{ui('erpSub')}</p>
          </div>
          <div className="overflow-hidden rounded-md border border-white/15 bg-white/5">
            <table className="w-full text-start text-[13px]">
              <thead className="bg-white/10 text-[11.5px] tracking-wide text-white/70 uppercase">
                <tr>
                  <th className="px-3 py-2 text-start">{ui('colLoc')}</th>
                  <th className="px-3 py-2 text-start">{ui('colDesc')}</th>
                  <th className="px-3 py-2 text-start">{ui('colStatus')}</th>
                  <th className="hidden px-3 py-2 text-start md:table-cell">{ui('colProducts')}</th>
                  <th className="hidden px-3 py-2 text-start sm:table-cell">{ui('colLot')}</th>
                  <th className="px-3 py-2 text-start">{ui('colSync')}</th>
                </tr>
              </thead>
              <tbody>
                {ERP_LOCATIONS.map((r, i) => {
                  const names = productsAt[r.code] ?? []
                  return (
                    <tr key={r.code} className="row-in border-t border-white/10" style={{ animationDelay: i * 180 + 'ms' }}>
                      <td className="px-3 py-1.5 font-mono font-semibold">{r.code}</td>
                      <td className="px-3 py-1.5 text-white/85">{r.description}</td>
                      <td className="px-3 py-1.5">
                        <span className="rounded-xs bg-white/15 px-1.5 py-0.5 text-[11.5px]">{r.status}</span>
                      </td>
                      <td className="hidden max-w-[260px] truncate px-3 py-1.5 text-white/75 md:table-cell" title={names.join(', ')}>
                        {names.length ? (
                          <>
                            {names.slice(0, 2).join(', ')}
                            {names.length > 2 && <span className="text-white/50"> +{names.length - 2}</span>}
                          </>
                        ) : (
                          <span className="text-white/35">{ui('none')}</span>
                        )}
                      </td>
                      <td className="hidden px-3 py-1.5 text-[#ffb4b4] sm:table-cell">? {ui('notTracked')}</td>
                      <td className="px-3 py-1.5 whitespace-nowrap text-[#ffd59a]">
                        <WifiOff className="me-1 inline size-3.5" />
                        {ui('notLive')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="gap-banner rounded-sm border-s-4 border-crit bg-white/10 px-3 py-2 text-[15px] font-medium">{ui('gap')}</p>
        </div>
      )}

      {stage === 'launch' && (
        <div key="launch" className={cn('flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center', stageClass)}>
          <p className="text-[13px] font-semibold tracking-widest text-green-100 uppercase">{ui('launchTitle')}</p>
          <h2 className="max-w-2xl text-[30px] leading-tight font-semibold sm:text-[40px]">{ui('launchSub')}</h2>
          <p className="flex items-center gap-2 text-[15px] text-white/80">
            <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            {ui('launching')}
          </p>
          <Button size="lg" className="border-white bg-white font-semibold text-forest hover:bg-green-50" onClick={enter}>
            {ui('enter')}
            <ArrowRight className="size-5 rtl:rotate-180" />
          </Button>
        </div>
      )}

      <p className="fixed inset-x-0 bottom-3 z-30 px-4 text-center text-[11.5px] text-white/55">{ui('note')}</p>
    </div>
  )
}
