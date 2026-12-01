/*
 * Smart Warehouse service worker — makes the app installable and lets it open without network.
 *  - Pages (navigation): network first, so a new deployment is always picked up; offline → cached shell.
 *  - Built assets (/assets/*, hashed file names): cache first (they never change).
 *  - Icons, fonts, manifest: stale-while-revalidate.
 *  - Never touched: other origins (Firebase Auth / Firestore, Google APIs), non-GET requests, /api/*.
 * A new version takes over immediately (skipWaiting + clients.claim); the page then offers a reload.
 * Caches of older workers are deleted; pages still served by the very first worker (which cached index.html
 * cache-first) are reloaded once so nobody stays stuck on an old copy.
 */
const VERSION = 'sw-v4'
const SHELL = `${VERSION}-shell`
const ASSETS = `${VERSION}-assets`
const scope = self.registration.scope

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll([scope, `${scope}manifest.json`]).catch(() => undefined)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, ASSETS])
      let legacy = false
      for (const key of await caches.keys()) {
        if (keep.has(key)) continue
        if (!key.startsWith('sw-')) legacy = true
        await caches.delete(key)
      }
      await self.clients.claim()
      // The first worker served a cached index.html forever: reload its pages onto the current version.
      if (legacy) for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(() => undefined)
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req)
          const copy = res.clone()
          caches.open(SHELL).then((c) => c.put(scope, copy))
          return res
        } catch {
          return (await caches.match(scope)) || Response.error()
        }
      })(),
    )
    return
  }

  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(ASSETS).then((c) => c.put(req, copy))
            }
            return res
          }),
      ),
    )
    return
  }

  if (/\.(png|jpg|jpeg|svg|webp|ico|woff2?|json)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSETS).then(async (c) => {
        const hit = await c.match(req)
        const net = fetch(req)
          .then((res) => {
            if (res.ok) c.put(req, res.clone())
            return res
          })
          .catch(() => hit)
        return hit || net
      }),
    )
  }
})
