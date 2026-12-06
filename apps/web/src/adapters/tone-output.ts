import { Gain, getContext, immediate, Limiter, start, Synth, Volume } from 'tone'
import { backingBeat, channelGain, firstBackingStep, instrumentFor, keyboardParts, noteFrequency, validBackingTempo,
  type AudioOutput, type BackingSettings, type InstrumentId, type KeyboardPart, type StudioMix } from '@zyphonia/music-engine'

type Voice = { synth: Synth; released: boolean }
type AudioState = 'locked' | 'unlocking' | 'ready' | 'audioError'
type BackingState = 'idle' | 'starting' | 'playing' | 'error'
type MixerBuses = Record<KeyboardPart | 'backing' | 'master', Gain>
const maxVoices = 32

export class ToneOutput implements AudioOutput {
  private voices = new Map<string, Voice>()
  private pending = new Map<string, { note: number; velocity: number }>()
  private volume?: Volume
  private limiter?: Limiter
  private buses?: MixerBuses
  private studioMix?: StudioMix
  private context?: ReturnType<typeof getContext>
  private metronome?: { timer: ReturnType<typeof setInterval>; synth?: Synth }
  private metronomeVersion = 0
  private backing?: { timer: ReturnType<typeof setInterval>; voices: Synth[] }
  private backingState: BackingState = 'idle'
  private backingVersion = 0
  private enabled = true
  private instrument = instrumentFor('triangle')
  private state: AudioState = 'locked'
  private unlockVersion = 0
  private listeners = new Set<() => void>()

  getSnapshot = () => this.state
  getMetronome = () => this.metronome !== undefined
  getBacking = () => this.backingState

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  setInstrument(id: InstrumentId) {
    const instrument = instrumentFor(id)
    if (instrument.id === this.instrument.id) return
    this.clearKeyboard()
    this.instrument = instrument
  }

  setStudioMix(mix?: StudioMix, transition: 'ramp' | 'immediate' = 'ramp') {
    const previous = this.studioMix
    this.studioMix = mix
    if (!mix || previous?.mode !== mix.mode ||
      (mix.mode === 'split' && previous.splitNote !== mix.splitNote) ||
      (mix.mode !== 'single' && previous.secondInstrumentId !== mix.secondInstrumentId)) this.clearKeyboard()
    if (!mix) this.stopBacking()
    this.applyMixLevels(transition)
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
      if (!this.buses) {
        const mix = this.studioMix
        const master = new Gain((mix?.master ?? 100) / 100).connect(this.volume)
        this.buses = {
          master,
          primary: new Gain(mix ? channelGain(mix.primary) : 1).connect(master),
          secondary: new Gain(mix ? channelGain(mix.secondary) : 1).connect(master),
          backing: new Gain(mix ? channelGain(mix.backing) : 1).connect(master),
        }
      }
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

  async startBacking(settings: BackingSettings) {
    if (!this.studioMix || !this.enabled || !validBackingTempo(settings.bpm) || this.backingState === 'playing' || this.backingState === 'starting') return
    const version = ++this.backingVersion
    this.setBackingState('starting')
    await this.unlock()
    if (version !== this.backingVersion) return
    if (this.state !== 'ready' || !this.buses || !this.clockRunning()) {
      this.setBackingState('error')
      return
    }

    const bus = this.buses.backing
    const bass = new Synth({ oscillator: { type: 'sine' },
      envelope: { attack: 0.006, decay: 0.1, sustain: 0.5, release: 0.05 },
    }).connect(bus)
    const chord = Array.from({ length: 3 }, () => new Synth({ oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.08, sustain: 0.28, release: 0.06 },
    }).connect(bus))
    const origin = immediate() + 0.04
    const beatSeconds = 60 / settings.bpm
    let step = 0
    const schedule = () => {
      const now = immediate()
      step = firstBackingStep(step, now, origin, beatSeconds)
      let time = origin + step * beatSeconds
      while (time < now + 0.12) {
        const beat = backingBeat(settings, step)
        if (beat.bass !== undefined) bass.triggerAttackRelease(noteFrequency(beat.bass), beatSeconds * 0.56, time, 0.65)
        beat.notes.forEach((note, index) => chord[index]!.triggerAttackRelease(noteFrequency(note), beatSeconds * 0.27, time, 0.27))
        step++
        time = origin + step * beatSeconds
      }
    }
    this.backing = { voices: [bass, ...chord], timer: setInterval(schedule, 25) }
    schedule()
    this.setBackingState('playing')
  }

  stopBacking() {
    this.backingVersion++
    if (this.backing) {
      clearInterval(this.backing.timer)
      for (const voice of this.backing.voices) voice.dispose()
      this.backing = undefined
    }
    this.setBackingState('idle')
  }

  attack(id: string, note: number, velocity: number) {
    if (!this.enabled) return
    if (this.state === 'unlocking') {
      if (this.pending.size < maxVoices || this.pending.has(id)) this.pending.set(id, { note, velocity })
      return
    }
    if (this.state !== 'ready' || !this.buses || !this.clockRunning()) return
    const time = immediate()
    for (const part of keyboardParts(this.studioMix, note)) {
      this.attackVoice(`${id}:${part}`, part, note, velocity, time, this.buses[part])
    }
  }

  private attackVoice(id: string, part: KeyboardPart, note: number, velocity: number, time: number, bus: Gain) {
    const instrument = part === 'secondary' ? instrumentFor(this.studioMix!.secondInstrumentId) : this.instrument
    let voice = this.voices.get(id)
    if (!voice) {
      if (this.voices.size >= maxVoices) {
        const oldest = [...this.voices].find(([, entry]) => entry.released) ?? this.voices.entries().next().value
        if (oldest) this.releaseVoice(oldest[0], true)
      }
      const synth = new Synth({
        oscillator: { type: instrument.waveform },
        envelope: instrument.envelope,
        onsilence: () => {
          const current = this.voices.get(id)
          if (current?.synth === synth && current.released) this.releaseVoice(id, true)
        },
      }).connect(bus)
      voice = { synth, released: false }
    }
    voice.released = false
    this.voices.delete(id)
    this.voices.set(id, voice)
    voice.synth.triggerAttack(noteFrequency(note), time, velocity / 127 * instrument.gain)
  }

  release(id: string, immediateStop = false) {
    this.pending.delete(id)
    this.releaseVoice(`${id}:primary`, immediateStop)
    this.releaseVoice(`${id}:secondary`, immediateStop)
  }

  private releaseVoice(id: string, immediateStop: boolean) {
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
    this.stopBacking()
    this.clearKeyboard()
  }

  dispose() {
    this.unlockVersion++
    this.panic()
    this.context?.off('statechange', this.onContextState)
    this.context = undefined
    if (this.buses) for (const bus of Object.values(this.buses)) bus.dispose()
    this.buses = undefined
    this.volume?.dispose()
    this.limiter?.dispose()
    this.volume = undefined
    this.limiter = undefined
    this.publish('locked')
  }

  private applyMixLevels(transition: 'ramp' | 'immediate') {
    if (!this.buses) return
    const mix = this.studioMix
    const { master, primary, secondary, backing } = this.buses
    const time = immediate()
    const set = (bus: Gain, value: number) => {
      if (transition === 'immediate') bus.gain.cancelScheduledValues(time).setValueAtTime(value, time)
      else bus.gain.rampTo(value, 0.02)
    }
    set(master, (mix?.master ?? 100) / 100)
    set(primary, mix ? channelGain(mix.primary) : 1)
    set(secondary, mix ? channelGain(mix.secondary) : 1)
    set(backing, mix ? channelGain(mix.backing) : 1)
  }

  private clearKeyboard() {
    this.pending.clear()
    for (const id of this.voices.keys()) this.releaseVoice(id, true)
  }

  private setBackingState(state: BackingState) {
    if (state === this.backingState) return
    this.backingState = state
    this.notify()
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
