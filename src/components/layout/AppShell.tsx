import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import {
  LayoutDashboard, Map, Boxes, ScanLine, ArrowRightLeft, ShieldCheck, Bell, ScrollText, Gauge, Printer, Menu, X, Search, RotateCcw,
  ChartColumnBig, UsersRound, LifeBuoy, type LucideIcon,
} from 'lucide-react'
import { useI18n, LOCALES, type AppLocale } from '@/i18n'
import { useUiStore } from '@/stores/ui'
import { useWarehouseStore } from '@/stores/warehouse'
import { useProfile } from '@/hooks/useAuth'
import { can, canOpen } from '@/auth/roles'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { NotificationBell } from './NotificationBell'
import { UserMenu } from './UserMenu'
import { ThemeToggle } from './ThemeToggle'

interface NavItem {
  to: string
  icon: LucideIcon
  label: string
  badge?: number
}

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const { t, locale, setLocale } = useI18n()
  const ui = useUiStore()
  const wh = useWarehouseStore()
  const profile = useProfile()
  const role = profile?.role ?? null
  const location = useLocation()
  const [confirmReset, setConfirmReset] = useState(false)
  const { setNavOpen, setSearchOpen } = ui

  const allGroups: { key: string; items: NavItem[] }[] = [
    { key: 'explore', items: [
      { to: '/overview', icon: LayoutDashboard, label: t('nav.overview') },
      { to: '/map', icon: Map, label: t('nav.map') },
      { to: '/products', icon: Boxes, label: t('nav.products') },
      { to: '/scan', icon: ScanLine, label: t('nav.scan') },
      { to: '/abc', icon: ChartColumnBig, label: t('nav.abc') },
    ] },
    { key: 'operate', items: [{ to: '/inventory', icon: ArrowRightLeft, label: t('nav.inventory') }] },
    { key: 'validate', items: [
      { to: '/quality', icon: ShieldCheck, label: t('nav.quality') },
      { to: '/alerts', icon: Bell, label: t('nav.alerts'), badge: wh.openAlerts.filter((a) => a.severity === 'CRITICAL').length },
      { to: '/audit', icon: ScrollText, label: t('nav.audit') },
    ] },
    { key: 'measure', items: [
      { to: '/impact', icon: Gauge, label: t('nav.impact') },
      { to: '/labels', icon: Printer, label: t('nav.labels') },
    ] },
    { key: 'admin', items: [{ to: '/employees', icon: UsersRound, label: t('nav.employees') }] },
    { key: 'help', items: [{ to: '/help', icon: LifeBuoy, label: t('nav.help') }] },
  ]
  // Each employee only sees the pages of their role.
  const groups = allGroups.map((g) => ({ ...g, items: g.items.filter((i) => canOpen(role, i.to)) })).filter((g) => g.items.length)

  const path = location.pathname
  const isActive = (to: string) => path === to || path.startsWith(to + '/') || (to === '/products' && path.startsWith('/lots/'))

  // Close the mobile drawer on navigation.
  useEffect(() => setNavOpen(false), [location.pathname, location.search, location.hash, setNavOpen])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setSearchOpen])

  function doReset() {
    wh.resetAll(profile?.code)
    setConfirmReset(false)
  }

  return (
    <div className="min-h-dvh lg:ps-64 print:ps-0">
      {/* Sidebar */}
      {ui.navOpen && <div className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setNavOpen(false)} />}
      <aside
        className={cn(
          'no-print fixed inset-y-0 start-0 z-40 flex w-64 flex-col border-e border-white/5 bg-sidebar text-white transition-transform lg:translate-x-0',
          ui.navOpen ? 'translate-x-0' : 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full',
        )}
        aria-label={t('nav.main')}
      >
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] p-1">
            <img src="logispark-mark.svg" alt="" className="h-auto w-full" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[16px] leading-5 font-bold tracking-[0.06em]">LOGISPARK</div>
            <div className="text-[12px] font-medium tracking-wide text-brand">DERBIGUM AFRICA</div>
          </div>
          <button className="ms-auto rounded-sm p-1 text-white/80 hover:bg-white/10 lg:hidden" aria-label={t('common.close')} onClick={() => setNavOpen(false)}>
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((g, gi) => (
            <div key={g.key} className="mt-3">
              <div className="flex items-center gap-2 px-2 pb-1 text-[12px] text-white/55">
                <span className="code text-white/40">{gi + 1}</span>
                {t(`nav.group.${g.key}`)}
              </div>
              {g.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-sm px-2.5 py-2 text-[14px] text-white/85 hover:bg-white/8 hover:text-white',
                    isActive(item.to) && 'bg-white/12 font-medium text-white',
                  )}
                >
                  {isActive(item.to) && <span className="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-brand" />}
                  <item.icon className="size-[18px] shrink-0 opacity-90" />
                  <span className="truncate">{item.label}</span>
                  {!!item.badge && <span className="code ms-auto rounded-xs bg-crit-500 px-1.5 text-[11px] font-semibold text-white">{item.badge}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-3 text-[12px] text-white/60">
          {profile && (
            <p className="mb-2 leading-snug text-white/75">
              {t('auth.signedInAs', { name: profile.name })} · <span className="code">{profile.code}</span>
              <br />
              {t(`role.${profile.role}`)}
            </p>
          )}
          {can(role, 'reset') && (
            <button className="inline-flex items-center gap-1.5 rounded-xs px-1.5 py-1 text-white/80 hover:bg-white/10 hover:text-white" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="size-3.5" /> {t('shell.masterReset')}
            </button>
          )}
        </div>
      </aside>

      {/* Top bar */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-surface/95 px-3 backdrop-blur pt-[env(safe-area-inset-top)] sm:gap-3 sm:px-5">
        <Button variant="ghost" className="px-2 lg:hidden" aria-label={t('nav.main')} onClick={() => setNavOpen(true)}>
          <Menu className="size-5" />
        </Button>
        <h1 className="truncate text-[15px] font-semibold">{title}</h1>

        <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
          <Button variant="secondary" size="sm" className="gap-2 max-md:px-2" onClick={() => setSearchOpen(true)}>
            <Search className="size-4" />
            <span className="max-md:hidden">{t('search.open')}</span>
            <span className="kbd max-lg:hidden">Ctrl K</span>
          </Button>
          <NotificationBell />
          <ThemeToggle className="max-sm:hidden" />
          <label className="sr-only max-sm:hidden" htmlFor="lang">{t('shell.language')}</label>
          <NativeSelect
            id="lang"
            value={locale}
            onChange={(e) => setLocale(e.target.value as AppLocale)}
            wrapperClassName="w-auto max-sm:hidden"
            className="py-1.5 text-[13px] max-sm:max-w-[84px]"
          >
            {LOCALES.map((l) => (
              <NativeSelectOption key={l.code} value={l.code}>{l.label}</NativeSelectOption>
            ))}
          </NativeSelect>
          <UserMenu />
        </div>
      </header>

      <main className={cn('mx-auto w-full max-w-[1500px] px-3 pt-5 pb-24 sm:px-6 sm:pt-6 print:p-0')}>{children}</main>

      <ConfirmDialog
        open={confirmReset}
        title={t('shell.masterReset')}
        message={t('shell.masterResetConfirm')}
        confirmLabel={t('shell.masterReset')}
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={doReset}
      />
    </div>
  )
}
