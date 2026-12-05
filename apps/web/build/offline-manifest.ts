import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'

export function offlineManifest(): Plugin {
  return {
    name: 'zyphonia-offline-manifest',
    apply: 'build',
    writeBundle: {
      order: 'post',
      async handler({ dir }) {
        if (!dir) return
        const assets = await readdir(join(dir, 'assets'))
        const licenses = await readdir(join(dir, 'licenses'))
        const names = ['index.html', ...assets.sort().map(name => 'assets/' + name),
          ...licenses.sort().map(name => 'licenses/' + name)]
        const files = await Promise.all(names.map(async name => {
          const bytes = await readFile(join(dir, name))
          return { path: '/' + name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
        }))
        await writeFile(join(dir, 'offline-manifest.json'), JSON.stringify({ files }))
      },
    },
  }
}
