import type { InstrumentId } from './instruments'

export const keyboardModes = ['single', 'layer', 'split'] as const
export const backingPatterns = ['straight', 'waltz'] as const
export const backingTempo = { min: 40, max: 220 }

export type MixerChannel = { level: number; muted: boolean }
export type BackingSettings = {
  pattern: typeof backingPatterns[number]
  key: number
  bpm: number
}
export type StudioMix = {
  mode: typeof keyboardModes[number]
  splitNote: number
  secondInstrumentId: InstrumentId
  master: number
  primary: MixerChannel
  secondary: MixerChannel
  backing: MixerChannel & BackingSettings
}

export const defaultStudioMix: StudioMix = {
  mode: 'single', splitNote: 60, secondInstrumentId: 'sine', master: 100,
  primary: { level: 100, muted: false }, secondary: { level: 65, muted: false },
  backing: { level: 55, muted: false, pattern: 'straight', key: 0, bpm: 96 },
}

const primary = ['primary'] as const
const secondary = ['secondary'] as const
const layer = ['primary', 'secondary'] as const
export type KeyboardPart = typeof layer[number]

export function keyboardParts(mix: Pick<StudioMix, 'mode' | 'splitNote'> | undefined, note: number): readonly KeyboardPart[] {
  if (mix?.mode === 'layer') return layer
  if (mix?.mode === 'split' && note < mix.splitNote) return secondary
  return primary
}

export function channelGain(channel: MixerChannel) {
  return channel.muted ? 0 : channel.level / 100
}

export function validBackingTempo(bpm: number) {
  return Number.isInteger(bpm) && bpm >= backingTempo.min && bpm <= backingTempo.max
}

// I–vi–IV–V, a bar per chord. Steps are quarter notes in both patterns.
const progression = [
  { root: 0, triad: [0, 4, 7] },
  { root: -3, triad: [0, 3, 7] },
  { root: -7, triad: [0, 4, 7] },
  { root: -5, triad: [0, 4, 7] },
]

export function backingBeat(settings: BackingSettings, step: number) {
  const beatsPerBar = settings.pattern === 'waltz' ? 3 : 4
  const beat = step % beatsPerBar
  const chord = progression[Math.floor(step / beatsPerBar) % progression.length]!
  const bass = beat === 0 || (beatsPerBar === 4 && beat === 2)
    ? 48 + settings.key + chord.root + (beat === 0 ? 0 : 7)
    : undefined
  const notes = beat === 0 ? [] : chord.triad.map(interval => 60 + settings.key + chord.root + interval)
  return { bass, notes }
}

export function firstBackingStep(next: number, now: number, origin: number, beatSeconds: number) {
  return Math.max(next, Math.ceil((now - origin) / beatSeconds))
}
