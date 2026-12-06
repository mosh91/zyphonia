type InstrumentManifest = {
  id: string
  version: 1
  kind: 'synth'
  waveform: 'sine' | 'triangle' | 'square'
  envelope: { attack: number; decay: number; sustain: number; release: number }
  gain: number
}

export const instruments = [
  { id: 'triangle', version: 1, kind: 'synth', waveform: 'triangle',
    envelope: { attack: 0.008, decay: 0.2, sustain: 0.42, release: 0.18 }, gain: 1 },
  { id: 'sine', version: 1, kind: 'synth', waveform: 'sine',
    envelope: { attack: 0.025, decay: 0.35, sustain: 0.7, release: 0.3 }, gain: 1 },
  { id: 'square', version: 1, kind: 'synth', waveform: 'square',
    envelope: { attack: 0.008, decay: 0.12, sustain: 0.3, release: 0.12 }, gain: 0.48 },
] as const satisfies readonly InstrumentManifest[]

export type InstrumentId = typeof instruments[number]['id']

export function instrumentFor(id: string) {
  return instruments.find(instrument => instrument.id === id) ?? instruments[0]
}
