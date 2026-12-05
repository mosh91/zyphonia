export const maxMidiBytes = 512 * 1024
const maxOnsets = 4096

type MidiPracticeTrack = { steps: number[][]; tooWide: boolean }
type MidiFile = { tracks: MidiPracticeTrack[]; ticksPerQuarter: number }
type MidiImport = { file: MidiFile } | { error: 'invalid' | 'unsupported' | 'tooLarge' | 'noNotes' }

class InvalidMidi extends Error {}

function readTrack(bytes: Uint8Array): MidiPracticeTrack {
  let offset = 0
  let running = 0
  let tick = 0
  const onsets = new Map<number, Set<number>>()
  function byte() {
    const value = bytes[offset++]
    if (value === undefined) throw new InvalidMidi()
    return value
  }
  function variable() {
    let value = 0
    for (let i = 0; i < 4; i++) {
      const next = byte()
      value = value * 128 + (next & 127)
      if (next < 128) return value
    }
    throw new InvalidMidi()
  }
  function data() {
    const value = byte()
    if (value >= 128) throw new InvalidMidi()
    return value
  }

  while (offset < bytes.length) {
    tick += variable()
    const next = bytes[offset]
    if (next === undefined) throw new InvalidMidi()
    const status = next >= 128 ? byte() : running
    if (status === 0xff || status === 0xf0 || status === 0xf7) {
      running = 0
      const meta = status === 0xff ? byte() : undefined
      const length = variable()
      offset += length
      if (offset > bytes.length) throw new InvalidMidi()
      if (meta === 0x2f) {
        if (length !== 0 || offset !== bytes.length) throw new InvalidMidi()
        const steps = [...onsets.values()].map(notes => [...notes].sort((a, b) => a - b))
        return { steps, tooWide: steps.some(notes => notes.length > 10) }
      }
      continue
    }

    if (status < 0x80 || status >= 0xf0) throw new InvalidMidi()
    running = status
    const kind = status >> 4
    const pitch = data()
    const velocity = kind === 0xc || kind === 0xd ? 0 : data()
    if (kind !== 9 || velocity === 0 || (status & 15) === 9) continue
    const notes = onsets.get(tick) ?? new Set<number>()
    notes.add(pitch)
    onsets.set(tick, notes)
    if (onsets.size > maxOnsets) throw new InvalidMidi()
  }
  throw new InvalidMidi()
}

export function parseMidiFile(bytes: Uint8Array): MidiImport {
  if (bytes.length > maxMidiBytes) return { error: 'tooLarge' }
  if (bytes.length < 14) return { error: 'invalid' }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0) !== 0x4d546864) return { error: 'invalid' }
  const headerSize = view.getUint32(4)
  const format = view.getUint16(8)
  const count = view.getUint16(10)
  const division = view.getUint16(12)
  if (headerSize < 6 || 8 + headerSize > bytes.length || count === 0 || (format === 0 && count !== 1) || division === 0) return { error: 'invalid' }
  if (format > 1 || division >= 0x8000 || count > 64) return { error: 'unsupported' }
  const tracks: MidiPracticeTrack[] = []
  let offset = 8 + headerSize
  try {
    while (offset + 8 <= bytes.length) {
      const kind = view.getUint32(offset)
      const size = view.getUint32(offset + 4)
      const end = offset + 8 + size
      if (end > bytes.length) return { error: 'invalid' }
      if (kind === 0x4d54726b) {
        if (tracks.length === count) return { error: 'invalid' }
        tracks.push(readTrack(bytes.subarray(offset + 8, end)))
      }
      offset = end
    }
  } catch (error) {
    if (!(error instanceof InvalidMidi)) throw error
    return { error: 'invalid' }
  }
  if (offset !== bytes.length || tracks.length !== count) return { error: 'invalid' }
  if (!tracks.some(track => track.steps.length && !track.tooWide)) return { error: 'noNotes' }
  return { file: { tracks, ticksPerQuarter: division } }
}

export function readMidiSource(source: string): MidiImport {
  if (source.length > maxMidiBytes * 2) return { error: 'tooLarge' }
  if (source.length % 2 || !/^[0-9a-f]+$/i.test(source)) return { error: 'invalid' }
  return parseMidiFile(Uint8Array.from({ length: source.length / 2 }, (_, i) => Number.parseInt(source.slice(i * 2, i * 2 + 2), 16)))
}
