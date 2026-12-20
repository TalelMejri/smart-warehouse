import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, BookOpen, Download, HelpCircle, ListChecks, Sparkles } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useProfile } from '@/hooks/useAuth'
import { GUIDE } from '@/content/guide'
import { canOpen } from '@/auth/roles'
import { useAssistant } from '@/services/assistant'
import { canInstall, usePwa } from '@/services/pwa'
import { useInstall } from '@/components/InstallPrompt'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'

/** User guide per role (same content the AI assistant answers from). */
export default function HelpPage() {
  const { t, locale } = useI18n()
  const profile = useProfile()
  const role = profile?.role
  const [all, setAll] = useState(false)
  const openAssistant = useAssistant((s) => s.setOpen)
  const installable = usePwa(canInstall)
  const { install, dialog } = useInstall()
  const guide = GUIDE[locale]
  const sections = guide.sections.filter((s) => all || s.roles === 'all' || (role && s.roles.includes(role)))

  return (
    <>
      <PageHeader title={t('help.title')} subtitle={t('help.subtitle', { role: role ? t(`role.${role}`) : '' })}>
        <Button variant="brand" onClick={() => openAssistant(true)}>
          <Sparkles className="size-4" /> {t('help.ask')}
        </Button>
        {installable && (
          <Button variant="secondary" onClick={install}>
            <Download className="size-4" /> {t('pwa.install')}
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t('help.show')}>
        <span className="text-[13px] text-ink-2">{t('help.show')}</span>
        {[false, true].map((v) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={all === v}
            onClick={() => setAll(v)}
            className={cn('rounded-full border px-3 py-1 text-[13px]', all === v ? 'border-brand bg-brand-50 font-medium text-ink' : 'border-line-strong text-ink-2 hover:bg-canvas')}
          >
            {v ? t('help.allRoles') : t('help.myRole')}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {sections.map((s, i) => (
            <article key={s.id} id={s.id} className="panel scroll-mt-20">
              <div className="panel-head">
                <h3 className="panel-title flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-brand-50 text-[12px] font-semibold text-brand-700">{i + 1}</span>
                  {s.title}
                </h3>
                {s.route && role && canOpen(role, s.route.split('?')[0]) && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to={s.route}>
                      {t('help.open')} <ArrowRight className="size-3.5 rtl:rotate-180" />
                    </Link>
                  </Button>
                )}
              </div>
              <div className="panel-body space-y-3 text-[14px]">
                <p className="text-ink-2">{s.intro}</p>
                <ol className="space-y-2">
                  {s.steps.map((step, j) => (
                    <li key={j} className="flex gap-3">
                      <span className="num mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-canvas text-[11.5px] font-semibold text-ink-2">{j + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
                {s.tips?.map((tip) => (
                  <p key={tip} className="rounded-sm border border-brand/30 bg-brand-50 px-3 py-2 text-[13px] text-ink">{tip}</p>
                ))}
                {s.roles !== 'all' && all && (
                  <p className="text-[12px] text-ink-3">{t('help.forRoles')}: {s.roles.map((r) => t(`role.${r}`)).join(' · ')}</p>
                )}
              </div>
            </article>
          ))}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <nav className="panel" aria-label={t('help.contents')}>
            <div className="panel-head">
              <h3 className="panel-title flex items-center gap-2"><ListChecks className="size-4 text-brand" />{t('help.contents')}</h3>
            </div>
            <ul className="p-2 text-[13.5px]">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} onClick={(e) => (e.preventDefault(), document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }))} className="block rounded-sm px-2 py-1.5 text-ink-2 hover:bg-canvas hover:text-ink">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <section className="panel">
            <div className="panel-head">
              <h3 className="panel-title flex items-center gap-2"><BookOpen className="size-4 text-brand" />{t('help.glossary')}</h3>
            </div>
            <dl className="space-y-2.5 p-4 text-[13px]">
              {guide.glossary.map((g) => (
                <div key={g.term}>
                  <dt className="font-semibold text-ink">{g.term}</dt>
                  <dd className="text-ink-2">{g.def}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="panel">
            <div className="panel-head">
              <h3 className="panel-title flex items-center gap-2"><HelpCircle className="size-4 text-brand" />{t('help.faq')}</h3>
            </div>
            <div className="divide-y divide-line">
              {guide.faq.map((f) => (
                <details key={f.q} className="group px-4 py-2.5 text-[13px]">
                  <summary className="cursor-pointer font-medium text-ink marker:text-brand">{f.q}</summary>
                  <p className="mt-1.5 text-ink-2">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </aside>
      </div>
      {dialog}
    </>
  )
}
