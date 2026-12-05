import { decodeMidi, type MusicEvent } from '@zyphonia/music-engine'

type MidiStatus = 'idle' | 'requesting' | 'unsupported' | 'insecure' | 'denied' | 'empty' |
  'opening' | 'connected' | 'disconnected' | 'midiError'
type MidiDevice = { id: string; name: string | null }
export type MidiSnapshot = { status: MidiStatus; devices: MidiDevice[]; selected: string }

export class WebMidiInput {
  private access?: MIDIAccess
  private port?: MIDIInput
  private ready = false
  private portVersion = 0
  private requestVersion = 0
  private preferred = ''
  private initial: MidiStatus
  private state: MidiSnapshot
  private listeners = new Set<() => void>()

  constructor(
    private readonly request: typeof navigator.requestMIDIAccess | undefined,
    secure: boolean,
    private readonly receive: (event: MusicEvent) => void,
    private readonly flush: (sourceId: string) => void,
  ) {
    this.initial = !secure ? 'insecure' : request ? 'idle' : 'unsupported'
    this.state = { status: this.initial, devices: [], selected: '' }
  }

  getSnapshot = () => this.state

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  async connect(preferred: string) {
    if (!this.request || this.initial === 'insecure' || this.state.status === 'requesting') return
    this.preferred = preferred || this.preferred
    if (this.access) {
      this.sync()
      return
    }
    const version = ++this.requestVersion
    this.publish('requesting', [])
    try {
      const access = await this.request({ sysex: false })
      if (version !== this.requestVersion) return
      this.access = access
      access.onstatechange = this.sync
      this.sync()
    } catch (error) {
      if (version !== this.requestVersion) return
      const denied = error instanceof DOMException &&
        (error.name === 'SecurityError' || error.name === 'NotAllowedError')
      this.publish(denied ? 'denied' : 'midiError', [])
    }
  }

  select(id: string) {
    this.preferred = id
    this.sync()
  }

  dispose() {
    this.requestVersion++
    if (this.access) this.access.onstatechange = null
    this.access = undefined
    this.detach()
    this.publish(this.initial, [])
  }

  private sync = () => {
    if (!this.access) return
    const inputs = [...this.access.inputs.values()].filter(input => input.state === 'connected')
    const devices = inputs.map(({ id, name }) => ({ id, name }))
    this.preferred ||= inputs[0]?.id ?? ''
    const next = inputs.find(input => input.id === this.preferred)
    if (next === this.port && next) {
      this.publish(this.ready ? 'connected' : 'opening', devices)
      return
    }
    this.detach()
    if (!next) {
      this.publish(this.preferred ? 'disconnected' : 'empty', devices)
      return
    }

    this.port = next
    const portVersion = ++this.portVersion
    this.publish('opening', devices)
    void next.open().then(() => {
      if (portVersion !== this.portVersion || next.state !== 'connected') return
      this.ready = true
      next.onmidimessage = message => {
        if (portVersion !== this.portVersion || !message.data) return
        const event = decodeMidi(message.data, next.id, message.timeStamp)
        if (event) this.receive(event)
      }
      this.publish('connected', this.state.devices)
    }, () => {
      if (portVersion !== this.portVersion) return
      this.detach()
      this.publish('midiError', this.state.devices)
    })
  }

  private detach() {
    const port = this.port
    this.portVersion++
    this.port = undefined
    this.ready = false
    if (!port) return
    port.onmidimessage = null
    this.flush(port.id)
    void port.close().catch(() => {})
  }

  private publish(status: MidiStatus, devices: MidiDevice[]) {
    this.state = { status, devices, selected: this.preferred }
    for (const listener of this.listeners) listener()
  }
}
