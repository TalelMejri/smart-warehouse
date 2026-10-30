import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

/**
 * Hash history: every QR code (…/#/lots/LOT-001) opens the right record on any static host
 * (Vercel, Netlify, GitHub Pages, a USB stick) without server rewrite rules.
 */
const routes: RouteRecordRaw[] = [
  { path: '/', name: 'landing', component: () => import('@/pages/LandingPage.vue'), meta: { layout: 'landing' } },
  { path: '/intro', name: 'intro', component: () => import('@/pages/IntroPage.vue'), meta: { layout: 'landing' } },
  { path: '/visit', name: 'visit', component: () => import('@/pages/SiteVisitPage.vue'), meta: { layout: 'landing' } },
  { path: '/overview', name: 'overview', component: () => import('@/pages/OverviewPage.vue'), meta: { title: 'nav.overview' } },
  { path: '/map', name: 'map', component: () => import('@/pages/MapPage.vue'), meta: { title: 'nav.map' } },
  { path: '/products', name: 'products', component: () => import('@/pages/ProductsPage.vue'), meta: { title: 'nav.products' } },
  { path: '/products/:id', name: 'product', component: () => import('@/pages/ProductDetailPage.vue'), meta: { title: 'nav.products' } },
  { path: '/lots/:id', name: 'lot', component: () => import('@/pages/LotPage.vue'), meta: { title: 'nav.trace' } },
  { path: '/scan', name: 'scan', component: () => import('@/pages/ScanPage.vue'), meta: { title: 'nav.scan' } },
  { path: '/inventory', name: 'inventory', component: () => import('@/pages/InventoryPage.vue'), meta: { title: 'nav.inventory' } },
  { path: '/quality', name: 'quality', component: () => import('@/pages/QualityPage.vue'), meta: { title: 'nav.quality' } },
  { path: '/alerts', name: 'alerts', component: () => import('@/pages/AlertsPage.vue'), meta: { title: 'nav.alerts' } },
  { path: '/process', name: 'process', component: () => import('@/pages/ProcessPage.vue'), meta: { title: 'nav.process' } },
  { path: '/lab', name: 'lab', component: () => import('@/pages/LabPage.vue'), meta: { title: 'nav.lab' } },
  { path: '/impact', name: 'impact', component: () => import('@/pages/ImpactPage.vue'), meta: { title: 'nav.impact' } },
  { path: '/audit', name: 'audit', component: () => import('@/pages/AuditPage.vue'), meta: { title: 'nav.audit' } },
  { path: '/labels', name: 'labels', component: () => import('@/pages/LabelsPage.vue'), meta: { title: 'nav.labels' } },
  { path: '/integration', name: 'integration', component: () => import('@/pages/IntegrationPage.vue'), meta: { title: 'nav.integration' } },
  { path: '/rationale', name: 'rationale', component: () => import('@/pages/RationalePage.vue'), meta: { title: 'nav.rationale' } },
  { path: '/:pathMatch(.*)*', name: 'notfound', component: () => import('@/pages/NotFoundPage.vue'), meta: { title: 'nav.notFound' } },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, _from, saved) {
    if (saved) return saved
    if (to.hash && !to.hash.startsWith('#/')) return { el: to.hash, behavior: 'smooth', top: 72 }
    return { top: 0 }
  },
})
