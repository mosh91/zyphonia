import { expect, it } from 'vitest'
import { encodeMidiTake, MidiTake } from './midi-recording'
import { parseMidiFile } from './midi-file'
import { instrumentFor, instruments } from './instruments'
import { MusicRouter } from './router'

it('maps live input into a playable standard MIDI file and closes pedals and held notes', () => {
  const origin = { source: 'midi', sourceId: 'device', channel: 2 } as const
  const router = new MusicRouter({ attack() {}, release() {}, panic() {} })
  const take = new MidiTake(100)
  const stop = router.observeInput({
    receive: event => take.receive(event),
    flush: (source, id) => take.flush(450, source, id),
  })
  router.receive({ ...origin, type: 'noteOff', timestampMs: 101, note: 50, velocity: 0 })
  router.receive({ ...origin, type: 'noteOn', timestampMs: 105, note: 60, velocity: 99 })
  router.receive({ ...origin, type: 'cc', timestampMs: 200, controller: 64, value: 127 })
  router.receive({ ...origin, type: 'noteOn', timestampMs: 240, note: 64, velocity: 72 })
  router.receive({ ...origin, type: 'noteOff', timestampMs: 270, note: 64, velocity: 8 })
  router.flushSource('midi', 'other')
  router.flushSource('midi', 'device')
  stop()
  router.receive({ ...origin, type: 'noteOn', timestampMs: 600, note: 72, velocity: 99 })
  const messages = take.finish(700)
  expect(messages).toEqual([[5, 0x91, 60, 99], [100, 0xb1, 64, 127], [140, 0x91, 64, 72],
    [170, 0x81, 64, 8], [350, 0x81, 60, 0], [350, 0xb1, 64, 0]])
  expect(parseMidiFile(encodeMidiTake(messages))).toEqual({
    file: { tracks: [{ steps: [[60], [64]], tooWide: false }], ticksPerQuarter: 500 },
  })
})

it('resolves bounded versioned synth manifests and defaults unknown IDs', () => {
  expect(new Set(instruments.map(item => item.id)).size).toBe(instruments.length)
  for (const item of instruments) {
    expect(item.version).toBe(1)
    expect(item.gain).toBeGreaterThan(0)
    expect(item.gain).toBeLessThanOrEqual(1)
    expect(item.envelope.sustain).toBeLessThanOrEqual(1)
  }
  expect(instrumentFor('unknown').id).toBe('triangle')
})
