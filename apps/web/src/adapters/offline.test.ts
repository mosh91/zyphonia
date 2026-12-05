import { expect, it } from 'vitest'
import { parseOfflineManifest } from './offline'

const files = ['/index.html', '/assets/main-a1.js'].map(path => ({ path, bytes: 1, sha256: 'a'.repeat(64) }))

it('accepts only bounded, unique build paths with byte counts and integrity metadata', () => {
  expect(parseOfflineManifest({ files })).toEqual(files)
  for (const asset of [null, { ...files[1], path: 'https://example.org/main.js' },
    { ...files[1], path: '/assets/../main.js' }, { ...files[1], path: '/index.html' },
    { ...files[1], bytes: 0 }, { ...files[1], bytes: 101 * 1024 ** 2 }, { ...files[1], sha256: 'invalid' }]) {
    expect(() => parseOfflineManifest({ files: [files[0], asset] })).toThrow()
  }
  expect(() => parseOfflineManifest({ files: [files[1]] })).toThrow()
})
