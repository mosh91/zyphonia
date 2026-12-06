import type { EventOrigin, MusicEvent } from './midi'

export interface AudioOutput {
  attack(id: string, note: number, velocity: number): void
  release(id: string, immediate?: boolean): void
  panic(): void
}

type Press = { count: number; velocity: number }
type Channel = EventOrigin & { sustain: boolean; notes: Map<number, Press> }
export type NoteState = { note: number; held: boolean; velocity: number }
export type MusicSnapshot = { notes: NoteState[]; sustain: boolean }

type InputObserver = {
  receive(event: MusicEvent): void
  flush(source?: EventOrigin['source'], sourceId?: string): void
}

export class MusicRouter {
  private channels = new Map<string, Channel>()
  private listeners = new Set<() => void>()
  private noteListeners = new Set<(note: number, held: ReadonlySet<number>, timestampMs: number) => void>()

  private inputObservers = new Set<InputObserver>()

  constructor(private readonly audio: AudioOutput) {}

  receive(event: MusicEvent) {
    for (const observer of this.inputObservers) observer.receive(event)
    const key = JSON.stringify([event.source, event.sourceId, event.channel])
    const channel = this.channels.get(key) ?? {
      source: event.source, sourceId: event.sourceId, sustain: false, notes: new Map<number, Press>(),
    }

    if (event.type === 'cc') {
      switch (event.controller) {
        case 64:
          channel.sustain = event.value >= 64
          if (!channel.sustain) this.releaseSustained(key, channel)
          break
        case 120:
          for (const note of channel.notes.keys()) this.audio.release(this.voiceId(key, note), true)
          channel.notes.clear()
          break
        case 121:
          channel.sustain = false
          this.releaseSustained(key, channel)
          break
        case 123:
          for (const press of channel.notes.values()) press.count = 0
          if (!channel.sustain) this.releaseSustained(key, channel)
          break
        default: return
      }
      this.commit(key, channel)
      return
    }

    const press = channel.notes.get(event.note)
    const voice = this.voiceId(key, event.note)
    if (event.type === 'noteOn' && event.velocity > 0) {
      channel.notes.set(event.note, { count: (press?.count ?? 0) + 1, velocity: event.velocity })
      this.audio.attack(voice, event.note, event.velocity)
      this.commit(key, channel)
      if (this.noteListeners.size > 0) {
        const held = new Set(this.snapshot().notes.filter(note => note.held).map(note => note.note))
        for (const listener of this.noteListeners) listener(event.note, held, event.timestampMs)
      }
    } else if (press && press.count > 0) {
      press.count--
      if (press.count === 0 && !channel.sustain) {
        channel.notes.delete(event.note)
        this.audio.release(voice)
      }
      this.commit(key, channel)
    }
  }

  flushSource(source: EventOrigin['source'], sourceId?: string) {
    for (const [key, channel] of this.channels) {
      if (channel.source !== source || (sourceId !== undefined && channel.sourceId !== sourceId)) continue
      for (const note of channel.notes.keys()) this.audio.release(this.voiceId(key, note), true)
      this.channels.delete(key)
    }
    this.publish()
    for (const observer of this.inputObservers) observer.flush(source, sourceId)
  }

  panic() {
    this.audio.panic()
    this.channels.clear()
    this.publish()
    for (const observer of this.inputObservers) observer.flush()
  }

  snapshot(): MusicSnapshot {
    const notes = new Map<number, NoteState>()
    let sustain = false
    for (const channel of this.channels.values()) {
      sustain ||= channel.sustain
      for (const [note, press] of channel.notes) {
        const prior = notes.get(note)
        notes.set(note, { note, held: Boolean(prior?.held) || press.count > 0, velocity: Math.max(prior?.velocity ?? 0, press.velocity) })
      }
    }
    return { notes: [...notes.values()].sort((a, b) => a.note - b.note), sustain }
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  onAttack(listener: (note: number, held: ReadonlySet<number>, timestampMs: number) => void) {
    this.noteListeners.add(listener)
    return () => { this.noteListeners.delete(listener) }
  }

  observeInput(observer: InputObserver) {
    this.inputObservers.add(observer)
    return () => { this.inputObservers.delete(observer) }
  }

  private voiceId(key: string, note: number) {
    return key + ':' + note
  }

  private releaseSustained(key: string, channel: Channel) {
    for (const [note, press] of channel.notes) {
      if (press.count > 0) continue
      channel.notes.delete(note)
      this.audio.release(this.voiceId(key, note))
    }
  }

  private commit(key: string, channel: Channel) {
    if (channel.sustain || channel.notes.size > 0) this.channels.set(key, channel)
    else this.channels.delete(key)
    this.publish()
  }

  private publish() {
    for (const listener of this.listeners) listener()
  }
}
