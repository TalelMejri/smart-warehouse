import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, ChevronDown, Eye, ShieldCheck } from 'lucide-react'
import { useI18n, LOCALES, type AppLocale } from '@/i18n'
import { VISIT_CHAPTERS, VISIT_INTRO, VISIT_LOGO, VISIT_UI } from '@/content/visit'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const TONE = { warn: 'bg-warn-500', crit: 'bg-crit', info: 'bg-green' } as const

export default function SiteVisitPage() {
  const { locale, setLocale } = useI18n()
  const ui = (k: string) => VISIT_UI[k][locale]
  const [progress, setProgress] = useState(0)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    function onScroll() {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    const io = new IntersectionObserver(
      (entries) => {
        const ids = entries.filter((e) => e.isIntersecting).map((e) => (e.target as HTMLElement).dataset.id!)
        if (ids.length) setRevealed((prev) => new Set([...prev, ...ids]))
      },
      { threshold: 0.15 },
    )
    document.querySelectorAll('[data-id]').forEach((el) => io.observe(el))
    return () => {
      window.removeEventListener('scroll', onScroll)
      io.disconnect()
    }
  }, [])

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="fixed inset-x-0 top-0 z-40 h-1 bg-forest/20">
        <div className="h-full bg-green transition-[width] duration-150" style={{ width: progress + '%' }} />
      </div>

      <header className="sticky top-0 z-30 border-b border-white/10 bg-forest/95 text-white backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1100px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="text-[14px] text-white/80 hover:text-white">
            {ui('back')}
          </Link>
          <div className="ms-auto flex items-center gap-2">
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as AppLocale)}
              className="rounded-sm border border-white/25 bg-transparent px-2 py-1.5 text-[13px] text-white [&>option]:text-ink"
            >
              {LOCALES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
            <Button asChild size="sm" className="border-white/30 bg-white text-forest hover:bg-green-50">
              <Link to="/overview">{ui('skip')}</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="bg-forest text-white">
        <div className="mx-auto flex min-h-[70dvh] max-w-[1100px] flex-col items-start justify-center gap-6 px-4 py-14 sm:px-6">
          <img src={VISIT_LOGO} alt="Derbigum Africa" className="size-28 rounded-lg bg-white p-2" />
          <h1 className="text-[38px] leading-tight font-bold tracking-tight sm:text-[54px]">
            {VISIT_INTRO.title[locale]}
            <br />
            <span className="text-green-100">Derbigum Africa</span>
          </h1>
          <p className="max-w-2xl text-[18px] text-white/90">{VISIT_INTRO.text[locale]}</p>
          <ul className="max-w-2xl space-y-1.5 text-[15px] text-white/80">
            {VISIT_INTRO.company[locale].map((c) => (
              <li key={c} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-green" />
                {c}
              </li>
            ))}
          </ul>
          <a
            href="#/visit"
            onClick={(e) => {
              e.preventDefault()
              document.getElementById('indoor')?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="mt-4 inline-flex items-center gap-2 text-[14px] text-white/80 hover:text-white"
          >
            <ChevronDown className="size-5 animate-bounce" />
            {ui('scroll')}
          </a>
        </div>
      </section>

      {VISIT_CHAPTERS.map((c, i) => (
        <section
          key={c.id}
          id={c.id}
          data-id={c.id}
          className={cn(
            'scroll-mt-14 border-b border-line py-14 transition-all duration-700',
            i % 2 ? 'bg-white' : 'bg-canvas',
            revealed.has(c.id) ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0',
          )}
        >
          <div className="mx-auto grid max-w-[1100px] items-start gap-10 px-4 sm:px-6 lg:grid-cols-2">
            <figure className={cn('lg:sticky lg:top-20', i % 2 && 'lg:order-2')}>
              <img src={c.image} alt={c.title[locale]} loading="lazy" className="max-h-[78dvh] w-full rounded-lg border border-line object-cover shadow-md" />
              <figcaption className="mt-2 text-[13px] text-ink-3">{c.caption[locale]}</figcaption>
            </figure>
            <div>
              <p className="mb-2 inline-flex items-center gap-2 text-[13px] font-semibold tracking-wide text-ink-2 uppercase">
                <span className={cn('size-2.5 rounded-full', TONE[c.tone])} />
                {c.kicker[locale]}
              </p>
              <h2 className="text-[28px] leading-tight font-semibold tracking-tight">{c.title[locale]}</h2>
              <h3 className="mt-6 flex items-center gap-2 text-[14px] font-semibold">
                <Eye className="size-4 text-warn" />
                {ui('seen')}
              </h3>
              <ul className="mt-2 space-y-2 text-[15px] text-ink-2">
                {c.points[locale].map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-warn-500" />
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-md border border-green/30 bg-green-50 p-4">
                <h3 className="flex items-center gap-2 text-[14px] font-semibold text-forest">
                  <ShieldCheck className="size-4" />
                  {ui('answer')}
                </h3>
                <p className="mt-1 text-[15px] text-ink-2">{c.answer[locale]}</p>
              </div>
            </div>
          </div>
        </section>
      ))}

      <section className="bg-forest text-white">
        <div className="mx-auto max-w-[1100px] px-4 py-16 sm:px-6">
          <h2 className="text-[32px] font-semibold tracking-tight">{ui('problemTitle')}</h2>
          <p className="mt-3 max-w-3xl text-[17px] text-white/90">{ui('problemText')}</p>
          <blockquote className="mt-6 max-w-3xl border-s-4 border-crit ps-4 text-[17px] font-medium">{ui('incident')}</blockquote>
          <p className="mt-4 text-[13px] text-white/60">{ui('note')}</p>
          <Button asChild size="lg" className="mt-8 border-white bg-white font-semibold text-forest hover:bg-green-50">
            <Link to="/intro">
              {ui('open')}
              <ArrowRight className="size-5 rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
