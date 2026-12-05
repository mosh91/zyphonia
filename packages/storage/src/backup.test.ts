import { expect, it } from 'vitest'
import { defaults } from './index'
import { makeBackup, readBackup } from './backup'

const song = { id: 'song', title: 'Test', source: 'C | G', createdAt: '2026-12-04T00:00:00.000Z' }

it('round-trips preferences, songs and attempts without the MIDI device identifier', () => {
  const data = makeBackup({ settings: { ...defaults, midiId: 'private-device' } as typeof defaults, songs: [song], attempts: [] })
  expect(readBackup(JSON.stringify(data))).toEqual(data)
  expect(data.settings).not.toHaveProperty('midiId')
  expect(data.settings).not.toHaveProperty('timingOffsetMs')
})

it('rejects malformed data, unsupported versions, invalid songs and duplicate IDs', () => {
  const backup = makeBackup({ settings: defaults, songs: [song], attempts: [] })
  expect(readBackup('invalid JSON')).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, version: 2 }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, songs: [{ ...song, source: 'lyric only' }] }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, songs: [song, song] }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, settings: { ...backup.settings, range: { low: 80, high: 60 } } }))).toBeUndefined()
})
