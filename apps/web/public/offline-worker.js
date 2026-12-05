/* global self, caches, fetch, URL, Response */
const downloads = 'zyphonia-offline-control-v1'
const pointer = '/.zyphonia-offline-current'

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('Range')) return
  const navigation = request.mode === 'navigate' && /^\/(?:$|learn(?:\/|$)|studio(?:\/|$)|settings(?:\/|$))/.test(url.pathname)
  if (!navigation && !/^\/(?:assets|licenses)\//.test(url.pathname)) return

  event.respondWith((async () => {
    const record = await caches.match(pointer, { cacheName: downloads })
    const name = record && (await record.json()).name
    if (typeof name !== 'string' || !name.startsWith('zyphonia-offline-build-')) return fetch(request)
    // Build assets are verified byte-for-byte and do not vary with the request's Origin header.
    if (!navigation) return (await caches.match(request, { cacheName: name, ignoreVary: true })) ?? fetch(request)

    try {
      return await fetch(request)
    } catch {
      return (await caches.match('/index.html', { cacheName: name, ignoreVary: true })) ?? Response.error()
    }
  })())
})
