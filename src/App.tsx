import { useEffect, type ReactNode } from 'react'
import { Link, Navigate, Outlet, ScrollRestoration, useLocation, useMatches, useRouteError } from 'react-router'
import { DatabaseZap, Loader2, ShieldOff, TriangleAlert } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { RouteMeta } from '@/router'
import { initSession, useSession } from '@/services/session'
import { useSync } from '@/services/sync'
import { warehouse } from '@/stores/warehouse'
import { PAGE_ROLES, ROLE_HOME, canOpen } from '@/auth/roles'
import { AppShell } from '@/components/layout/AppShell'
import { ToastStack } from '@/components/layout/ToastStack'
import { GlobalSearch } from '@/components/layout/GlobalSearch'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'
import { BrandLoader, NavigationProgress, hidePreloader } from '@/components/ui/BrandLoader'
import InstallPrompt from '@/components/InstallPrompt'
import { AssistantPanel } from '@/components/assistant/AssistantPanel'

/**
 * Root layout. Public pages (landing, intro, site visit, login) render full-screen.
 * Every other page requires a signed-in, active employee whose role may open it,
 * and is shown inside the application shell once the shared data is loaded.
 */
export default function App() {
  const { t, locale } = useI18n()
  const location = useLocation()
  const matches = useMatches()
  const meta = (matches[matches.length - 1]?.handle ?? {}) as RouteMeta
  const fullScreen = meta.layout === 'landing' || meta.public
  const title = meta.title ? t(meta.title) : ''
  const session = useSession()
  const role = session.profile?.role ?? null

  useEffect(() => initSession(), [])
  // The first screen of React is ready (or shows the same brand loader): fade the HTML preloader out.
  useEffect(() => hidePreloader(), [])

  useEffect(() => {
    document.title = title ? `${title} — Smart Warehouse` : 'Smart Warehouse — ' + t('landing.tagline')
  }, [title, t, locale])

  let page: ReactNode
  if (fullScreen) page = <Outlet />
  else if (session.status === 'loading') page = <FullScreenLoader text={t('auth.loading')} />
  else if (session.status !== 'signedIn' || !role) page = <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  else
    page = (
      <AppShell title={title}>
        {canOpen(role, location.pathname) ? (
          <DataGate>
            {/* Remount the page when the path changes (e.g. /lots/A → /lots/B). */}
            <Outlet key={location.pathname} />
          </DataGate>
        ) : (
          <AccessDenied path={location.pathname} />
        )}
      </AppShell>
    )

  return (
    <>
      {page}
      {session.status === 'signedIn' && <GlobalSearch />}
      {session.status === 'signedIn' && !fullScreen && <AssistantPanel />}
      <NavigationProgress />
      <ToastStack />
      <InstallPrompt />
      <ScrollRestoration />
    </>
  )
}

function FullScreenLoader({ text }: { text: string }) {
  return <BrandLoader text={text} />
}

/** Waits for the live database copy; lets a supervisor load the initial dataset into an empty database. */
function DataGate({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { phase, busy, error } = useSync()
  const profile = useSession((s) => s.profile)

  if (phase === 'ready') return <>{children}</>
  if (phase === 'error')
    return (
      <EmptyState icon={TriangleAlert} title={t('data.errorTitle')} text={error ?? undefined}>
        <Button onClick={() => window.location.reload()}>{t('data.retry')}</Button>
      </EmptyState>
    )
  if (phase === 'empty')
    return (
      <EmptyState icon={DatabaseZap} title={t('data.emptyTitle')} text={profile?.role === 'SUPERVISOR' ? t('data.emptySupervisor') : t('data.emptyStaff')}>
        {profile?.role === 'SUPERVISOR' && (
          <Button disabled={busy} onClick={() => warehouse.api.resetAll(profile.code)}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <DatabaseZap className="size-4" />} {busy ? t('data.seeding') : t('data.seed')}
          </Button>
        )}
      </EmptyState>
    )
  return <BrandLoader inline text={t('data.loading')} />
}

function AccessDenied({ path }: { path: string }) {
  const { t } = useI18n()
  const role = useSession((s) => s.profile?.role)
  const allowed = PAGE_ROLES['/' + (path.split('/')[1] ?? '')] ?? []
  return (
    <EmptyState icon={ShieldOff} title={t('access.deniedTitle')} text={t('access.deniedText', { roles: allowed.map((r) => t(`role.${r}`)).join(', ') })}>
      {role && (
        <Button asChild>
          <Link to={ROLE_HOME[role]}>{t('access.home')}</Link>
        </Button>
      )}
    </EmptyState>
  )
}

export function RouteError() {
  const error = useRouteError()
  const { t } = useI18n()
  console.error(error)
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">{t('notFound.title')}</h1>
      <p className="max-w-md text-sm text-ink-2">{error instanceof Error ? error.message : String(error)}</p>
      <Button asChild>
        <Link to="/" reloadDocument>
          {t('nav.home')}
        </Link>
      </Button>
    </div>
  )
}
