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

it('round-trips planner preferences, accepts older backups and rejects unsupported choices', () => {
  const backup = makeBackup({ settings: { ...defaults, plan: { focus: 'reading', minutes: 45 } }, songs: [], attempts: [] })
  expect(readBackup(JSON.stringify(backup))?.settings.plan).toEqual({ focus: 'reading', minutes: 45 })
  delete backup.settings.plan
  expect(readBackup(JSON.stringify(backup))).toBeDefined()
  expect(readBackup(JSON.stringify({ ...backup, settings: { ...backup.settings, plan: { focus: 'invalid', minutes: 0 } } }))).toBeUndefined()
})

it('preserves the original MIDI source in a backup and rejects damaged MIDI', () => {
  const midi = { ...song, midi: true as const, source: '4d546864000000060000000100604d54726b0000000800903c6400ff2f00' }
  const backup = makeBackup({ settings: defaults, songs: [midi], attempts: [] })
  expect(readBackup(JSON.stringify(backup))?.songs).toEqual([midi])
  expect(readBackup(JSON.stringify({ ...backup, songs: [{ ...midi, source: midi.source.slice(0, -2) }] }))).toBeUndefined()
})

it('preserves imported ABC text and rejects ABC with unsupported notation', () => {
  const abc = { ...song, abc: true as const, source: 'X:1\nT:Test\nK:G\nG A B |]' }
  const backup = makeBackup({ settings: defaults, songs: [abc], attempts: [] })
  expect(readBackup(JSON.stringify(backup))?.songs).toEqual([abc])
  expect(readBackup(JSON.stringify({ ...backup, songs: [{ ...abc, source: 'K:G\n|: G A B :|' }] }))).toBeUndefined()
})

it('round-trips valid media markers and rejects unordered cue times', () => {
  const timeline = { id: song.id, source: { kind: 'local' as const, recordingId: 'recording' },
    cues: [{ chord: 0, seconds: 1.25 }, { chord: 1, seconds: 3 }] }
  const backup = makeBackup({ settings: defaults, songs: [song], attempts: [], timelines: [timeline] })
  expect(readBackup(JSON.stringify(backup))?.timelines).toEqual([timeline])
  expect(readBackup(JSON.stringify({ ...backup, timelines: [{ ...timeline, cues: [...timeline.cues].reverse() }] }))).toBeUndefined()
})

it('round-trips the synth choice and MIDI takes, and rejects malformed MIDI messages', () => {
  const midiTakes = [{ id: 'take', createdAt: song.createdAt,
    events: [[0, 0x90, 60, 90], [200, 0x80, 60, 0]] as [number, number, number, number][] }]
  const backup = makeBackup({ settings: { ...defaults, instrumentId: 'sine' }, songs: [], attempts: [], midiTakes })
  const restored = readBackup(JSON.stringify(backup))
  expect(restored?.settings.instrumentId).toBe('sine')
  expect(restored?.midiTakes).toEqual(midiTakes)
  expect(readBackup(JSON.stringify({ ...backup, midiTakes: [{ ...midiTakes[0], events: [[4, 0x90, 60, 90], [1, 0xf0, 60, 0]] }] }))).toBeUndefined()
})

it('round-trips a Studio mix and accepts a backup made before the mixer', () => {
  const studioMix = { ...defaults.studioMix, mode: 'split' as const, splitNote: 64, master: 75,
    secondInstrumentId: 'square' as const, primary: { level: 90, muted: true },
    backing: { ...defaults.studioMix.backing, pattern: 'waltz' as const, bpm: 111, key: 3 } }
  const backup = makeBackup({ settings: { ...defaults, studioMix }, songs: [], attempts: [] })
  expect(readBackup(JSON.stringify(backup))?.settings.studioMix).toEqual(studioMix)
  for (const invalid of [{ ...studioMix, splitNote: 128 }, { ...studioMix, master: -1 },
    { ...studioMix, backing: { ...studioMix.backing, bpm: 221 } }]) {
    expect(readBackup(JSON.stringify({ ...backup, settings: { ...backup.settings, studioMix: invalid } }))).toBeUndefined()
  }
  delete backup.settings.studioMix
  expect(readBackup(JSON.stringify(backup))).toEqual(backup)
})

it('round-trips ordered performance cues and validates their preset references', () => {
  const preset = { id: 'synth', title: 'Keys', instrumentId: defaults.instrumentId, studioMix: defaults.studioMix, updatedAt: song.createdAt }
  const cue = { id: 'one', title: 'Opening', presetId: preset.id }
  const setlist = { id: 'set', title: 'Evening', cues: [cue, { ...cue, id: 'two', title: 'Finale' }], updatedAt: song.createdAt }
  const backup = makeBackup({ settings: defaults, songs: [], attempts: [], presets: [preset], setlists: [setlist] })
  expect(readBackup(JSON.stringify(backup))).toEqual(backup)
  expect(readBackup(JSON.stringify({ ...backup, presets: [] }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, presets: [preset, preset] }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, setlists: [{ ...setlist, cues: [cue, cue] }] }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, setlists: [{ ...setlist, cues: [] }] }))).toBeUndefined()
  expect(readBackup(JSON.stringify({ ...backup, setlists: [{ ...setlist, id: '../set' }] }))).toBeUndefined()
})
