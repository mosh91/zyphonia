const control = 'zyphonia-offline-control-v1'
const pointer = '/.zyphonia-offline-current'
const prefix = 'zyphonia-offline-build-'
type Asset = { path: string; bytes: number; sha256: string }

export function parseOfflineManifest(data: unknown): Asset[] {
  const files = (data as { files?: unknown } | null)?.files
  if (!Array.isArray(files) || files.length > 256) throw new Error('Invalid offline manifest')
  const paths = new Set<string>()
  let size = 0
  for (const file of files) {
    if (!file || typeof file.path !== 'string' ||
      !/^\/(?:index\.html|(?:assets|licenses)\/[\w-]+\.[\w]+)$/.test(file.path) ||
      paths.has(file.path) || !Number.isSafeInteger(file.bytes) || file.bytes <= 0 ||
      typeof file.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Invalid offline asset')
    paths.add(file.path)
    size += file.bytes
  }
  if (!paths.has('/index.html') || paths.size < 2 || size > 100 * 1024 * 1024) throw new Error('Incomplete offline manifest')
  return files
}

export function supportsOffline() {
  return import.meta.env.PROD && window.isSecureContext && 'caches' in window && 'serviceWorker' in navigator && !!crypto.subtle
}

async function currentDownload(): Promise<{ name: string; files: Asset[] } | undefined> {
  const stored = await caches.match(pointer, { cacheName: control })
  if (!stored) return
  const data = await stored.json()
  if (typeof data.name !== 'string' || !data.name.startsWith(prefix)) throw new Error('Invalid offline download')
  return { name: data.name, files: parseOfflineManifest(data) }
}

export async function offlineStatus(requiredAsset?: string) {
  const download = await currentDownload()
  if (!download) return { state: 'empty' as const }
  if (requiredAsset && !download.files.some(file => file.path === requiredAsset)) return { state: 'incomplete' as const }
  const available = await Promise.all(download.files.map(file => caches.match(file.path, { cacheName: download.name })))
  if (!available.every(Boolean) || !(await navigator.serviceWorker.getRegistration('/'))?.active) {
    return { state: 'incomplete' as const }
  }
  return { state: 'ready' as const, bytes: download.files.reduce((sum, file) => sum + file.bytes, 0) }
}

function exclusive<T>(operation: () => Promise<T>) {
  return navigator.locks ? navigator.locks.request('zyphonia-offline-download', operation) : operation()
}

export function downloadOffline() {
  return exclusive(async () => {
    const signal = AbortSignal.timeout(60000)
    const manifest = await fetch('/offline-manifest.json', { cache: 'no-store', signal })
    if (!manifest.ok) throw new Error('Offline manifest unavailable')
    const files = parseOfflineManifest(await manifest.json())
    const name = prefix + crypto.randomUUID()
    const cache = await caches.open(name)
    try {
      for (const file of files) {
        const response = await fetch(file.path, { cache: 'no-store', redirect: 'error', signal })
        if (!response.ok) throw new Error('Offline asset unavailable')
        const bytes = await response.clone().arrayBuffer()
        const digest = await crypto.subtle.digest('SHA-256', bytes)
        const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
        if (bytes.byteLength !== file.bytes || sha256 !== file.sha256) throw new Error('Offline asset changed')
        await cache.put(file.path, response)
      }
      await navigator.serviceWorker.register('/offline-worker.js', { updateViaCache: 'none' })
      const wait = AbortSignal.timeout(10000)
      await new Promise<void>((resolve, reject) => {
        const abort = () => reject(wait.reason)
        wait.addEventListener('abort', abort, { once: true })
        void navigator.serviceWorker.ready.then(() => {
          wait.removeEventListener('abort', abort)
          resolve()
        })
      })
      const previous = await currentDownload().catch(() => undefined)
      const registry = await caches.open(control)
      await registry.put(pointer, new Response(JSON.stringify({ name, files })))
      if (previous) await caches.delete(previous.name).catch(() => {})
    } catch (error) {
      await caches.delete(name).catch(() => {})
      throw error
    }
  })
}

export function removeOffline() {
  return exclusive(async () => {
    await caches.delete(control)
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix)).map(name => caches.delete(name)))
  })
}
