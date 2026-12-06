import type { EventOrigin, MusicEvent } from './midi'

export const maxTakeMs = 30 * 60 * 1000
export const maxTakeEvents = 12000
export type RecordedMessage = [ms: number, status: number, data1: number, data2: number]

type Channel = EventOrigin & {
  channel: number
  down: Map<number, number>
  sustained: boolean
}

export class MidiTake {
  private events: RecordedMessage[] = []
  private channels = new Map<string, Channel>()
  private lastTime = 0
  private noteAttacks = 0

  constructor(private readonly startedAt: number) {}

  get hasNotes() { return this.noteAttacks > 0 }
  get full() { return this.events.length >= maxTakeEvents }

  receive(event: MusicEvent) {
    if (event.timestampMs < this.startedAt || this.full) return
    const key = JSON.stringify([event.source, event.sourceId, event.channel])
    const channel = this.channels.get(key) ?? { source: event.source, sourceId: event.sourceId,
      channel: event.channel, down: new Map<number, number>(), sustained: false }
    const index = channel.channel - 1

    if (event.type === 'cc') {
      if (![64, 120, 121, 123].includes(event.controller)) return
      if (event.controller === 64) channel.sustained = event.value >= 64
      if (event.controller === 121) channel.sustained = false
      if (event.controller === 120 || event.controller === 123) channel.down.clear()
      this.write(event.timestampMs, 0xb0 + index, event.controller, event.value)
    } else {
      const count = channel.down.get(event.note) ?? 0
      if (event.type === 'noteOn' && event.velocity > 0) {
        channel.down.set(event.note, count + 1)
        this.noteAttacks++
        this.write(event.timestampMs, 0x90 + index, event.note, event.velocity)
      } else if (count) {
        if (count === 1) channel.down.delete(event.note)
        else channel.down.set(event.note, count - 1)
        this.write(event.timestampMs, 0x80 + index, event.note, event.velocity)
      }
    }
    if (channel.down.size || channel.sustained) this.channels.set(key, channel)
    else this.channels.delete(key)
  }

  flush(at: number, source?: EventOrigin['source'], id?: string) {
    for (const [key, channel] of this.channels) {
      if (source !== undefined && (channel.source !== source || (id !== undefined && channel.sourceId !== id))) continue
      for (const [note, count] of channel.down) {
        for (let i = 0; i < count; i++) this.write(at, 0x80 + channel.channel - 1, note, 0)
      }
      if (channel.sustained) this.write(at, 0xb0 + channel.channel - 1, 64, 0)
      this.channels.delete(key)
    }
  }

  finish(at: number): RecordedMessage[] {
    this.flush(at)
    return this.events.slice()
  }

  private write(at: number, status: number, a: number, b: number) {
    this.lastTime = Math.max(this.lastTime, Math.min(maxTakeMs, Math.round(at - this.startedAt)))
    this.events.push([this.lastTime, status, a, b])
  }
}

function delta(value: number): number[] {
  const bytes = [value & 127]
  while ((value >>= 7) > 0) bytes.unshift((value & 127) | 128)
  return bytes
}

export function encodeMidiTake(events: readonly RecordedMessage[]) {
  // At 120 BPM and 500 ticks per quarter, one tick represents one millisecond.
  const track = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]
  let previous = 0
  for (const [at, status, a, b] of events) {
    track.push(...delta(at - previous), status, a, b)
    previous = at
  }
  track.push(0, 0xff, 0x2f, 0)
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 1, 244]
  const length = track.length
  return Uint8Array.from([...header, 0x4d, 0x54, 0x72, 0x6b,
    (length >>> 24) & 255, (length >>> 16) & 255, (length >>> 8) & 255, length & 255, ...track])
}
