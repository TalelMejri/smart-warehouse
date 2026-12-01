import { useState } from 'react'
import { FileText, QrCode, ArrowDown, ArrowRight, Eye, ShieldAlert, ShieldCheck, Info, Database } from 'lucide-react'
import { useI18n } from '@/i18n'
import { AS_IS, TO_BE, COMPARISON, type Stage } from '@/content/process'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import { UiModal } from '@/components/ui/UiModal'

type Side = 'asis' | 'tobe'
const paperCount = AS_IS.filter((s) => s.artifact && ['entrySlip', 'transferSlip', 'pickingList', 'exitSlip'].includes(s.artifact)).length

export default function ProcessPage() {
  const { t, locale } = useI18n()
  const [open, setOpen] = useState<{ side: Side; stage: Stage; index: number } | null>(null)

  function show(side: Side, stage: Stage, index: number) {
    setOpen({ side, stage, index })
  }
  const detail = open ? open.stage.text[locale] : null

  return (
    <>
      <PageHeader title={t('process.title')} subtitle={t('process.subtitle')} />

      <div className="mb-4 flex items-start gap-2 rounded-md border border-line bg-surface px-3 py-2.5 text-[13px] text-ink-2">
        <Info className="mt-0.5 size-4 shrink-0 text-info" />
        <span>{t('process.note')}</span>
      </div>

      {/* column headers */}
      <div className="sticky top-14 z-10 -mx-1 mb-2 grid grid-cols-[1fr_28px_1fr] gap-2 bg-canvas/95 px-1 py-2 backdrop-blur">
        <div className="rounded-sm bg-ink-2 px-3 py-2 text-white">
          <div className="text-[15px] font-semibold">{t('process.asis')}</div>
          <div className="text-[12px] text-white/75">{t('process.asisSub', { n: paperCount })}</div>
        </div>
        <div />
        <div className="rounded-sm bg-forest px-3 py-2 text-white">
          <div className="text-[15px] font-semibold">{t('process.tobe')}</div>
          <div className="text-[12px] text-white/75">{t('process.tobeSub')}</div>
        </div>
      </div>

      <ol className="space-y-0">
        {AS_IS.map((a, i) => {
          const tb = TO_BE[i]
          const RecIcon = tb.artifact === 'QR' ? QrCode : Database
          return (
            <li key={a.id}>
              <div className="grid grid-cols-[1fr_28px_1fr] items-stretch gap-2">
                <button className="panel group flex items-start gap-3 p-3 text-start hover:border-ink-3" onClick={() => show('asis', a, i)}>
                  <span className="code flex size-7 shrink-0 items-center justify-center rounded-full bg-canvas text-[12px] font-semibold text-ink-2">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold">
                      {a.text[locale].title}
                      {a.observed && (
                        <span className="chip bg-warn-50 text-warn">
                          <Eye className="size-3" />
                          {t('process.reported')}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-ink-2">{a.text[locale].what}</span>
                  </span>
                  <ShieldAlert className="size-4 shrink-0 text-warn opacity-70 group-hover:opacity-100" />
                </button>
                <div className="flex items-center justify-center text-ink-3">
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </div>
                <button className="panel group flex items-start gap-3 border-green/40 p-3 text-start hover:border-forest" onClick={() => show('tobe', tb, i)}>
                  <span className="code flex size-7 shrink-0 items-center justify-center rounded-full bg-forest text-[12px] font-semibold text-white">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold">{tb.text[locale].title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-[12.5px] text-ink-2">{tb.text[locale].what}</span>
                  </span>
                  <ShieldCheck className="size-4 shrink-0 text-green opacity-70 group-hover:opacity-100" />
                </button>
              </div>
              {/* information flow between stages */}
              {i < AS_IS.length - 1 && (
                <div className="grid grid-cols-[1fr_28px_1fr] gap-2 py-1">
                  <div className="flex items-center gap-2 ps-6 text-[12px] text-ink-3">
                    <ArrowDown className="size-3.5" />
                    {a.artifact && (
                      <span className="chip border border-dashed border-ink-3/50 bg-surface text-ink-2">
                        <FileText className="size-3" />
                        {t(`process.doc.${a.artifact}`)}
                      </span>
                    )}
                  </div>
                  <div />
                  <div className="flex items-center gap-2 ps-6 text-[12px] text-ink-3">
                    <ArrowDown className="size-3.5 text-brand" />
                    <span className="chip bg-green-50 text-green-700">
                      <RecIcon className="size-3" />
                      {t(`process.rec.${tb.artifact}`)}
                    </span>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <section className="panel mt-6 overflow-x-auto">
        <div className="panel-head">
          <h3 className="panel-title">{t('process.compareTitle')}</h3>
        </div>
        <table className="table min-w-[680px]">
          <thead>
            <tr>
              <th className="w-44">{t('process.dimension')}</th>
              <th>{t('process.asis')}</th>
              <th>{t('process.tobe')}</th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map((c) => (
              <tr key={c.id}>
                <td className="font-medium">{c.text[locale][0]}</td>
                <td className="text-ink-2">{c.text[locale][1]}</td>
                <td className="text-forest">{c.text[locale][2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <UiModal
        open={!!open}
        title={open && detail ? `${open.side === 'asis' ? t('process.asis') : t('process.tobe')} ${open.index + 1} — ${detail.title}` : ''}
        onClose={() => setOpen(null)}
      >
        {open && detail && (
          <dl className="space-y-3 text-[14px]">
            <div>
              <dt className="text-[12.5px] font-medium text-ink-3">{t('process.f.what')}</dt>
              <dd>{detail.what}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] font-medium text-ink-3">{t('process.f.info')}</dt>
              <dd>{detail.info}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] font-medium text-ink-3">{t('process.f.role')}</dt>
              <dd>{detail.role}</dd>
            </div>
            <div className={cn('rounded-sm p-3', open.side === 'asis' ? 'bg-warn-50' : 'bg-green-50')}>
              <dt className={cn('text-[12.5px] font-medium', open.side === 'asis' ? 'text-warn' : 'text-green-700')}>{open.side === 'asis' ? t('process.f.risk') : t('process.f.control')}</dt>
              <dd>{detail.risk}</dd>
            </div>
            <div>
              <dt className="text-[12.5px] font-medium text-ink-3">{open.side === 'asis' ? t('process.f.opportunity') : t('process.f.digital')}</dt>
              <dd>{detail.digital}</dd>
            </div>
            <div className="border-t border-line pt-3">
              {open.side === 'asis' ? (
                <Button variant="secondary" size="sm" onClick={() => show('tobe', TO_BE[open.index], open.index)}>
                  {t('process.seeTobe')} <ArrowRight className="size-3.5 rtl:rotate-180" />
                </Button>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => show('asis', AS_IS[open.index], open.index)}>
                  <ArrowRight className="size-3.5 rotate-180 rtl:rotate-0" /> {t('process.seeAsis')}
                </Button>
              )}
            </div>
          </dl>
        )}
      </UiModal>
    </>
  )
}
