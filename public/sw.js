const CACHE = 'shop-app-v1'
const BASE = '/my-shop-manager/'

// প্রথমবার অ্যাপের ফাইলগুলো ফোনে জমা রাখে
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const page = await fetch(BASE, { cache: 'reload' })
      if (!page.ok) throw new Error('page not loaded')
      const html = await page.clone().text()
      const files = [...html.matchAll(/(?:src|href)="(\/my-shop-manager\/[^"]+)"/g)].map((m) => m[1])
      await cache.addAll(files)
      await cache.put(BASE, page)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return
  const key = request.mode === 'navigate' ? BASE : request

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const saved = await cache.match(key)
      // assets ফাইলের নাম বদলায়, তাই জমা থাকলে সেটাই ব্যবহার করা নিরাপদ
      if (saved && url.pathname.startsWith(BASE + 'assets/')) return saved
      // বাকিগুলো আগে ইন্টারনেট থেকে, না পেলে জমা রাখা কপি
      try {
        const options = saved ? { signal: AbortSignal.timeout(4000), cache: 'no-cache' } : {}
        const fresh = await fetch(request.url, options)
        if (fresh.ok) await cache.put(key, fresh.clone())
        else if (saved) return saved
        return fresh
      } catch (error) {
        if (saved) return saved
        throw error
      }
    })(),
  )
})
