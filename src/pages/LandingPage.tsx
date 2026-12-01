import { lazy, Suspense, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Bot, CalendarCheck, Download, Globe, QrCode, ShieldCheck } from 'lucide-react'
import { useI18n, LOCALES, type AppLocale } from '@/i18n'
import { useTheme } from '@/stores/theme'
import { canInstall, usePwa } from '@/services/pwa'
import { useInstall } from '@/components/InstallPrompt'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Button } from '@/components/ui/button'
import { holdPreloader } from '@/components/ui/BrandLoader'
import './LandingPage.css'

const WarehouseScene = lazy(() => import('@/components/landing/WarehouseScene'))

/** Entrance delay of a `.reveal` element. */
const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

const FEATURES = [
  { id: 'qc', icon: ShieldCheck },
  { id: 'qr', icon: QrCode },
  { id: 'count', icon: CalendarCheck },
  { id: 'ai', icon: Bot },
] as const

/** Public entry page. Follows the light / dark theme (toggle in the header); colours come from LandingPage.css. */
export default function LandingPage() {
  const { t, locale, setLocale } = useI18n()
  const mode = useTheme((s) => s.mode)
  const installable = usePwa(canInstall)
  const { install, dialog } = useInstall()
  // Keep the brand preloader until the 3D scene has drawn its first frame (max 3 s): the page appears complete.
  const [releasePreloader] = useState(() => holdPreloader('landing-3d', 3000))

  return (
    <div className="landing relative isolate min-h-dvh overflow-hidden">
      {/* ===== backdrop ===== */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="hero-grid absolute inset-0" />
        <div className="glow-navy absolute top-[-20%] left-[-10%] h-[620px] w-[820px] rounded-full blur-[140px]" />
        <div className="glow-orange absolute top-[30%] right-[-14%] h-[520px] w-[520px] rounded-full blur-[140px]" />
      </div>

      {/* ===== header ===== */}
      <header className="relative z-20">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-2 px-4 pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5" aria-label="Smart Warehouse — Derbigum Africa">
            <img src="brand-hippo-sm.png" alt="" className="h-9 w-auto" />
            <span className="flex flex-col leading-tight max-[460px]:hidden">
              <span className="l-fg font-display text-[15px] font-semibold">Smart Warehouse</span>
              <span className="text-[11px] font-semibold tracking-[0.14em] text-[#e8590c] dark:text-[#fc671a]">DERBIGUM AFRICA</span>
            </span>
          </Link>
          <div className="ms-auto flex items-center gap-2">
            <label className="relative flex items-center">
              <Globe className="l-muted pointer-events-none absolute start-2.5 size-4" />
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value as AppLocale)}
                className="l-chip h-9 appearance-none rounded-md border ps-8 pe-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-[#fc671a]/60 [&>option]:text-[#141c2b]"
                aria-label={t('shell.language')}
              >
                {LOCALES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
            </label>
            <ThemeToggle onDark={mode === 'dark'} className={mode === 'dark' ? '' : 'border-[#c6cdd8] bg-white/70'} />
            <Button asChild size="sm" variant="brand" className="h-9 px-4 max-[380px]:hidden">
              <Link to="/login">{t('landing.openApp')}</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* ===== hero ===== */}
      <main className="relative z-10">
        <section className="mx-auto grid max-w-[1240px] items-center gap-6 px-4 pt-8 pb-10 sm:px-6 lg:min-h-[640px] lg:grid-cols-[1.05fr_1fr] lg:pt-4">
          <div className="relative z-10 text-center lg:text-start">
            <div className="reveal" style={delay(0)}>
              <span className="l-chip inline-flex items-center gap-2 rounded-full border py-1 ps-2.5 pe-3 text-[12.5px] backdrop-blur">
                <span className="live-dot" aria-hidden="true" />
                {t('landing.kicker')}
              </span>
            </div>
            <h1 className="hero-title reveal mt-6 text-[38px] leading-[1.06] font-bold tracking-[-0.03em] sm:text-[54px] lg:text-[62px]" style={delay(90)}>
              {t('landing.subtitle').replace(/-/g, '‑')}
            </h1>
            <p className="l-muted reveal mx-auto mt-5 max-w-[560px] text-[16px] leading-relaxed sm:text-[18px] lg:mx-0" style={delay(180)}>
              {t('landing.pitch')}
            </p>
            <div className="reveal mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start" style={delay(270)}>
              <Button asChild size="lg" variant="brand" className="h-12 rounded-lg px-6 text-[15px] shadow-[0_14px_40px_-12px_rgba(252,103,26,0.8)]">
                <Link to="/login">
                  {t('landing.openApp')} <ArrowRight className="size-4 rtl:rotate-180" />
                </Link>
              </Button>
              {installable && (
                <Button size="lg" className="l-chip h-12 rounded-lg border px-5 text-[14px]" onClick={install}>
                  <Download className="size-4" /> {t('pwa.install')}
                </Button>
              )}
            </div>
          </div>

          <div className="relative -mx-4 h-[340px] sm:h-[440px] lg:mx-0 lg:h-[600px]">
            <div className="scene-wrap reveal absolute inset-0" style={delay(120)}>
              <Suspense fallback={null}>
                <WarehouseScene key={mode} mode={mode} onReady={releasePreloader} className="absolute inset-0" />
              </Suspense>
            </div>
            <div className="l-card pointer-events-none absolute start-6 bottom-4 hidden rounded-lg border px-3.5 py-2.5 text-[12.5px] backdrop-blur sm:block">
              <div className="l-fg flex items-center gap-2 font-semibold">
                <QrCode className="size-4 text-[#fc671a]" /> {t('landing.sceneCaption')}
              </div>
              <div className="l-muted mt-0.5">{t('landing.sceneNote')}</div>
            </div>
          </div>
        </section>

        {/* ===== features ===== */}
        <section className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <article key={f.id} className="reveal feature-card l-card rounded-xl border p-5 backdrop-blur" style={delay(380 + i * 70)}>
                <span className="flex size-10 items-center justify-center rounded-lg bg-[#fc671a]/15 text-[#e8590c] dark:text-[#fc671a]">
                  <f.icon className="size-5" />
                </span>
                <h2 className="l-fg mt-3.5 text-[16px] font-semibold">{t(`landing.card.${f.id}.title`)}</h2>
                <p className="l-muted mt-1.5 text-[13.5px] leading-relaxed">{t(`landing.card.${f.id}.text`)}</p>
              </article>
            ))}
          </div>
          <p className="l-faint mt-10 text-center text-[12px]">© {new Date().getFullYear()} Derbigum Africa · Smart Warehouse</p>
        </section>
      </main>
      {dialog}
    </div>
  )
}
