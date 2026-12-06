import { getContext, immediate, Limiter, start, Synth, Volume } from 'tone'
import { instrumentFor, noteFrequency, type AudioOutput, type InstrumentId } from '@zyphonia/music-engine'

type Voice = { synth: Synth; released: boolean }
type AudioState = 'locked' | 'unlocking' | 'ready' | 'audioError'
const maxVoices = 32

export class ToneOutput implements AudioOutput {
  private voices = new Map<string, Voice>()
  private pending = new Map<string, { note: number; velocity: number }>()
  private volume?: Volume
  private limiter?: Limiter
  private context?: ReturnType<typeof getContext>
  private metronome?: { timer: ReturnType<typeof setInterval>; synth?: Synth }
  private metronomeVersion = 0
  private enabled = true
  private instrument = instrumentFor('triangle')
  private state: AudioState = 'locked'
  private unlockVersion = 0
  private listeners = new Set<() => void>()

  getSnapshot = () => this.state
  getMetronome = () => this.metronome !== undefined

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  setInstrument(id: InstrumentId) {
    const instrument = instrumentFor(id)
    if (instrument.id === this.instrument.id) return
    for (const voice of this.voices.keys()) this.release(voice, true)
    this.instrument = instrument
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) this.panic()
  }

  unlock = async () => {
    if (!this.enabled || this.state === 'unlocking' || (this.state === 'ready' && getContext().state === 'running')) return
    const version = ++this.unlockVersion
    this.publish('unlocking')
    try {
      await start()
      if (version !== this.unlockVersion) return
      const context = getContext()
      if (context.state !== 'running') throw new Error('Audio context did not start')
      if (!this.context) {
        this.context = context
        context.on('statechange', this.onContextState)
      }
      this.limiter ??= new Limiter(-1).toDestination()
      this.volume ??= new Volume(-16).connect(this.limiter)
      this.publish('ready')
      for (const [id, { note, velocity }] of this.pending) this.attack(id, note, velocity)
    } catch {
      if (version === this.unlockVersion) this.publish('audioError')
    } finally {
      if (version === this.unlockVersion) this.pending.clear()
    }
  }

  clockMs = () => immediate() * 1000
  clockRunning = () => getContext().state === 'running'

  // DOM input timestamps use performance time. Sample the two clocks at dispatch.
  inputClockMs(timestampMs: number) {
    return this.clockMs() + (timestampMs - performance.now())
  }

  async startMetronome(bpm: number, options?: { beats: number; silent: boolean }) {
    if (!Number.isInteger(bpm) || bpm < 40 || bpm > 220 || this.metronome) return
    const version = ++this.metronomeVersion
    const silent = options?.silent === true
    if (silent) {
      await start()
      if (getContext().state !== 'running') return
    } else {
      await this.unlock()
      if (!this.enabled || this.state !== 'ready' || !this.volume) return
    }
    if (version !== this.metronomeVersion) return
    const synth = silent ? undefined : new Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.02, sustain: 0.05, release: 0.02 },
    }).connect(this.volume!)
    let beat = 0
    const origin = immediate() + (options ? 0.15 : 0.025)
    let next = origin
    const seconds = 60 / bpm
    const schedule = () => {
      const now = immediate()
      if (next < now) {
        const missed = Math.ceil((now - next) / seconds)
        next += missed * seconds
        beat += missed
      }
      while (next < now + 0.12 && beat < (options?.beats ?? Infinity)) {
        synth?.triggerAttackRelease(beat % 4 === 0 ? 1450 : 950, 0.045, next, 0.55)
        beat++
        next += seconds
      }
    }
    schedule()
    this.metronome = { synth, timer: setInterval(schedule, 25) }
    this.notify()
    return origin * 1000
  }

  stopMetronome() {
    this.metronomeVersion++
    if (!this.metronome) return
    clearInterval(this.metronome.timer)
    this.metronome.synth?.dispose()
    this.metronome = undefined
    this.notify()
  }

  attack(id: string, note: number, velocity: number) {
    if (!this.enabled) return
    if (this.state === 'unlocking') {
      if (this.pending.size < maxVoices || this.pending.has(id)) this.pending.set(id, { note, velocity })
      return
    }
    if (this.state !== 'ready' || !this.volume || getContext().state !== 'running') return
    let voice = this.voices.get(id)
    if (!voice) {
      if (this.voices.size >= maxVoices) {
        const oldest = [...this.voices].find(([, entry]) => entry.released) ?? this.voices.entries().next().value
        if (oldest) this.release(oldest[0], true)
      }
      const synth = new Synth({
        oscillator: { type: this.instrument.waveform },
        envelope: this.instrument.envelope,
        onsilence: () => {
          const current = this.voices.get(id)
          if (current?.synth === synth && current.released) this.release(id, true)
        },
      }).connect(this.volume)
      voice = { synth, released: false }
    }
    voice.released = false
    this.voices.delete(id)
    this.voices.set(id, voice)
    voice.synth.triggerAttack(noteFrequency(note), immediate(), velocity / 127 * this.instrument.gain)
  }

  release(id: string, immediateStop = false) {
    this.pending.delete(id)
    const voice = this.voices.get(id)
    if (!voice) return
    if (immediateStop) {
      this.voices.delete(id)
      voice.synth.dispose()
    } else if (!voice.released) {
      voice.released = true
      voice.synth.triggerRelease(immediate())
    }
  }

  panic() {
    this.stopMetronome()
    this.pending.clear()
    for (const id of this.voices.keys()) this.release(id, true)
  }

  dispose() {
    this.unlockVersion++
    this.panic()
    this.context?.off('statechange', this.onContextState)
    this.context = undefined
    this.volume?.dispose()
    this.limiter?.dispose()
    this.volume = undefined
    this.limiter = undefined
    this.publish('locked')
  }

  private onContextState = () => {
    if (this.context?.state === 'running' || this.state !== 'ready') return
    this.panic()
    this.publish('locked')
  }

  private publish(state: AudioState) {
    this.state = state
    this.notify()
  }

  private notify() {
    for (const listener of this.listeners) listener()
  }
}
