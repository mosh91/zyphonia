export type NoteSource = 'midi' | 'virtual' | 'computer'
export type EventOrigin = { source: NoteSource; sourceId: string }
type MusicalEvent = EventOrigin & { channel: number; timestampMs: number }

export type MusicEvent = MusicalEvent & (
  | { type: 'noteOn' | 'noteOff'; note: number; velocity: number }
  | { type: 'cc'; controller: number; value: number }
)

export function decodeMidi(data: ArrayLike<number>, sourceId: string, timestampMs: number): MusicEvent | undefined {
  const [status, first, second] = [data[0], data[1], data[2]]
  if (
    status === undefined || status < 0x80 || status >= 0xf0 ||
    first === undefined || first > 127 || first < 0 ||
    second === undefined || second > 127 || second < 0
  ) return

  const origin = { source: 'midi' as const, sourceId, channel: (status & 0x0f) + 1, timestampMs }
  switch (status >> 4) {
    case 0x8: return { ...origin, type: 'noteOff', note: first, velocity: second }
    case 0x9: return { ...origin, type: second === 0 ? 'noteOff' : 'noteOn', note: first, velocity: second }
    case 0xb: return { ...origin, type: 'cc', controller: first, value: second }
  }
}
