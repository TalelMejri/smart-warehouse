import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { useI18n } from '@/i18n'
import { RATIONALE } from '@/content/rationale'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/ui/PageHeader'

const COLS = ['problem', 'mechanism', 'rule', 'validate', 'kpi'] as const

export default function RationalePage() {
  const { t, locale } = useI18n()
  return (
    <>
      <PageHeader title={t('rationale.title')} subtitle={t('rationale.subtitle')} />
      <div className="space-y-3">
        {RATIONALE.map((r) => (
          <article key={r.id} className="panel">
            <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
              <h3 className="text-[15px] font-semibold">{r.text[locale].feature}</h3>
              <Link to={r.route} className="link ms-auto inline-flex items-center gap-1 text-[13px]">
                {t('rationale.try')} <ArrowRight className="size-3.5 rtl:rotate-180" />
              </Link>
            </header>
            <dl className="grid gap-x-5 gap-y-3 p-4 text-[13.5px] md:grid-cols-5">
              {COLS.map((c) => (
                <div key={c}>
                  <dt className={cn('mb-0.5 text-[12px] font-medium', c === 'problem' ? 'text-warn' : c === 'rule' ? 'text-forest' : 'text-ink-3')}>{t(`rationale.col.${c}`)}</dt>
                  <dd className="text-ink-2">{r.text[locale][c]}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </>
  )
}
