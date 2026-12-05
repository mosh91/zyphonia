import { describe, expect, it, vi } from 'vitest'
import { MusicRouter, decodeMidi, keyboardLayout, noteFrequency, noteName, type MusicEvent } from './index'

const origin = { source: 'midi' as const, sourceId: 'casio', channel: 1, timestampMs: 25 }
const attack = (note = 60, velocity = 95, override = {}) =>
  ({ type: 'noteOn', note, velocity, ...origin, ...override }) satisfies MusicEvent
const release = (note = 60, override = {}) =>
  ({ type: 'noteOff', note, velocity: 7, ...origin, ...override }) satisfies MusicEvent
const cc = (controller: number, value = 0) => ({ type: 'cc', controller, value, ...origin }) satisfies MusicEvent

function fixture() {
  const audio = { attack: vi.fn(), release: vi.fn(), panic: vi.fn() }
  return { audio, router: new MusicRouter(audio) }
}

describe('MIDI message normalization', () => {
  it('preserves velocity and channel, and decodes zero velocity as note-off', () => {
    expect(decodeMidi(Uint8Array.of(0x9f, 64, 110), 'casio', 25)).toEqual(attack(64, 110, { channel: 16 }))
    expect(decodeMidi(Uint8Array.of(0x90, 60, 0), 'casio', 25)).toEqual({ ...release(), velocity: 0 })
    expect(decodeMidi(Uint8Array.of(0x80, 60, 7), 'casio', 25)).toEqual(release())
    expect(decodeMidi(Uint8Array.of(0xb0, 64, 127), 'casio', 25)).toEqual(cc(64, 127))
  })

  it('ignores truncated, malformed and system messages', () => {
    for (const values of [[0x90, 60], [0x90, 128, 60], [0xf0, 64, 60], [0xe0, 64, 60]]) {
      expect(decodeMidi(Uint8Array.from(values), 'casio', 0)).toBeUndefined()
    }
  })
})

describe('Note routing', () => {
  it('keeps keys held for repeated attacks until all their note-offs arrive', () => {
    const { audio, router } = fixture()
    router.receive(attack())
    router.receive(attack(60, 82))
    router.receive(release())
    expect(audio.release).not.toHaveBeenCalled()
    expect(router.snapshot().notes).toEqual([{ note: 60, velocity: 82, held: true }])
    router.receive(release())
    expect(audio.release).toHaveBeenCalledExactlyOnceWith(audio.attack.mock.calls[1]?.[0])
    expect(router.snapshot().notes).toEqual([])
  })

  it('distinguishes held keys from sustain and isolates channels and sources', () => {
    const { audio, router } = fixture()
    router.receive(cc(64, 64))
    router.receive(attack())
    router.receive(release())
    router.receive(attack(60, 71, { channel: 2 }))
    router.receive(attack(64, 87, { source: 'virtual', sourceId: 'virtual' }))
    router.receive(release(60, { channel: 2 }))
    expect(audio.release).toHaveBeenCalledExactlyOnceWith(audio.attack.mock.calls[1]?.[0])
    expect(router.snapshot()).toEqual({
      sustain: true, notes: [{ note: 60, velocity: 95, held: false }, { note: 64, velocity: 87, held: true }],
    })
    router.flushSource('midi', 'casio')
    expect(audio.release).toHaveBeenLastCalledWith(audio.attack.mock.calls[0]?.[0], true)
    expect(router.snapshot()).toEqual({ sustain: false, notes: [{ note: 64, held: true, velocity: 87 }] })
    router.panic()
    expect(audio.panic).toHaveBeenCalledOnce()
    expect(router.snapshot()).toEqual({ sustain: false, notes: [] })
  })

  it('respects sustain on all-notes-off and silences immediately on all-sound-off', () => {
    const { audio, router } = fixture()
    router.receive(cc(64, 127))
    router.receive(attack())
    router.receive(cc(123))
    expect(audio.release).not.toHaveBeenCalled()
    expect(router.snapshot().notes[0]?.held).toBe(false)
    router.receive(cc(64, 63))
    expect(audio.release).toHaveBeenCalledOnce()
    router.receive(attack(67))
    router.receive(cc(120))
    expect(audio.release).toHaveBeenLastCalledWith(audio.attack.mock.calls[1]?.[0], true)
    expect(router.snapshot().notes).toEqual([])
  })

  it('passes only physically held pitches to the evaluator and cleans up subscriptions', () => {
    const { router } = fixture()
    const listener = vi.fn()
    const unsubscribe = router.onAttack(listener)
    router.receive(cc(64, 127))
    router.receive(attack())
    router.receive(release())
    router.receive(attack(64))
    expect(listener).toHaveBeenLastCalledWith(64, new Set([64]), origin.timestampMs)
    unsubscribe()
    router.receive(attack(67))
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('Keyboard theory', () => {
  it('names and tunes notes and includes black keys at either range boundary', () => {
    expect(noteName(60, 'american')).toBe('C4')
    expect(noteName(60, 'latin')).toBe('Do4')
    expect(noteFrequency(69)).toBe(440)
    expect(noteFrequency(57)).toBe(220)
    const { keys, width } = keyboardLayout({ low: 61, high: 63 })
    expect(keys[0]).toMatchObject({ note: 61, black: true, x: 0 })
    expect(keys[1]).toMatchObject({ note: 62, black: false })
    expect(keys[2]!.x + keys[2]!.width).toBeCloseTo(width)
    expect(keyboardLayout({ low: 61, high: 61 }).width).toBeCloseTo(0.6)
  })
})
