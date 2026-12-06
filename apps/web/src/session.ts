import { MusicRouter, type MusicSnapshot, type NoteSource } from '@zyphonia/music-engine'
import { LocalStore } from '@zyphonia/storage'
import { ToneOutput } from './adapters/tone-output'
import { WebMidiInput } from './adapters/web-midi'

const audio = new ToneOutput()
const router = new MusicRouter(audio)
const midi = new WebMidiInput(navigator.requestMIDIAccess?.bind(navigator), window.isSecureContext,
  event => {
    if (!document.hidden && document.hasFocus()) router.receive(event)
  }, id => router.flushSource('midi', id))
const store = new LocalStore()

function play(note: number, velocity: number, source: Exclude<NoteSource, 'midi'>, timestampMs = performance.now()) {
  router.receive({
    type: velocity > 0 ? 'noteOn' : 'noteOff', note, velocity, source, sourceId: source,
    channel: 1, timestampMs,
  })
}

export function observeMusic(publish: (snapshot: MusicSnapshot) => void) {
  let frame = 0
  const schedule = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      publish(router.snapshot())
    })
  }
  const stop = router.subscribe(schedule)
  schedule()
  return () => {
    stop()
    cancelAnimationFrame(frame)
  }
}

export const session = { audio, midi, router, store, play }
