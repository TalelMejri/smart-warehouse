import type { ComponentType } from 'react'
import { createHashRouter, type RouteObject } from 'react-router'
import App, { RouteError } from '@/App'
import { BrandLoader } from '@/components/ui/BrandLoader'

export interface RouteMeta {
  /** Full-screen public page without the application shell (no sign-in needed). */
  layout?: 'landing'
  /** Public page without the shell (login). */
  public?: boolean
  /** i18n key of the page title. */
  title?: string
}

type PageModule = { default: ComponentType }
const page = (load: () => Promise<PageModule>, handle: RouteMeta = {}): Pick<RouteObject, 'lazy' | 'handle'> => ({
  handle,
  lazy: async () => ({ Component: (await load()).default }),
})

/**
 * Hash history: every QR code (…/#/lots/LOT-001) opens the right record on any static host
 * (Vercel, Netlify, GitHub Pages, a USB stick) without server rewrite rules.
 */
const routes: RouteObject[] = [
  { path: '/', ...page(() => import('@/pages/LandingPage'), { layout: 'landing' }) },
  { path: '/intro', ...page(() => import('@/pages/IntroPage'), { layout: 'landing' }) },
  { path: '/visit', ...page(() => import('@/pages/SiteVisitPage'), { layout: 'landing' }) },
  { path: '/login', ...page(() => import('@/pages/LoginPage'), { public: true, title: 'auth.title' }) },
  { path: '/employees', ...page(() => import('@/pages/EmployeesPage'), { title: 'nav.employees' }) },
  { path: '/abc', ...page(() => import('@/pages/AbcPage'), { title: 'nav.abc' }) },
  { path: '/overview', ...page(() => import('@/pages/OverviewPage'), { title: 'nav.overview' }) },
  { path: '/map', ...page(() => import('@/pages/MapPage'), { title: 'nav.map' }) },
  { path: '/products', ...page(() => import('@/pages/ProductsPage'), { title: 'nav.products' }) },
  { path: '/products/:id', ...page(() => import('@/pages/ProductDetailPage'), { title: 'nav.products' }) },
  { path: '/lots/:id', ...page(() => import('@/pages/LotPage'), { title: 'nav.trace' }) },
  { path: '/scan', ...page(() => import('@/pages/ScanPage'), { title: 'nav.scan' }) },
  { path: '/inventory', ...page(() => import('@/pages/InventoryPage'), { title: 'nav.inventory' }) },
  { path: '/quality', ...page(() => import('@/pages/QualityPage'), { title: 'nav.quality' }) },
  { path: '/alerts', ...page(() => import('@/pages/AlertsPage'), { title: 'nav.alerts' }) },
  { path: '/process', ...page(() => import('@/pages/ProcessPage'), { title: 'nav.process' }) },
  { path: '/impact', ...page(() => import('@/pages/ImpactPage'), { title: 'nav.impact' }) },
  { path: '/audit', ...page(() => import('@/pages/AuditPage'), { title: 'nav.audit' }) },
  { path: '/labels', ...page(() => import('@/pages/LabelsPage'), { title: 'nav.labels' }) },
  { path: '/help', ...page(() => import('@/pages/HelpPage'), { title: 'nav.help' }) },
  { path: '/rationale', ...page(() => import('@/pages/RationalePage'), { title: 'nav.rationale' }) },
  { path: '*', ...page(() => import('@/pages/NotFoundPage'), { title: 'nav.notFound' }) },
]

export const router = createHashRouter([
  {
    element: <App />,
    errorElement: <RouteError />,
    // While the first page's code downloads, the HTML preloader (index.html) stays on screen.
    hydrateFallbackElement: <BrandLoader />,
    children: routes,
  },
])
