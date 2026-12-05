import { expect, it, vi } from 'vitest'
import { WebMidiInput } from './web-midi'

function input(id: string) {
  return {
    id, name: id, state: 'connected',
    open: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
    onmidimessage: null as ((event: { data: Uint8Array; timeStamp: number }) => void) | null,
  }
}

it('requests input permission without SysEx and cleans up when switching or reconnecting', async () => {
  const casio = input('casio')
  const other = input('other')
  const access = {
    inputs: new Map([[casio.id, casio], [other.id, other]]),
    onstatechange: null as (() => void) | null,
  }
  const request = vi.fn().mockResolvedValue(access)
  const receive = vi.fn()
  const flush = vi.fn()
  const midi = new WebMidiInput(request, true, receive, flush)
  expect(midi.getSnapshot().status).toBe('idle')
  await midi.connect('')
  expect(request).toHaveBeenCalledExactlyOnceWith({ sysex: false })
  expect(midi.getSnapshot().selected).toBe('casio')
  casio.onmidimessage?.({ data: Uint8Array.of(0x90, 60, 70), timeStamp: 10 })
  expect(receive).toHaveBeenCalledWith(expect.objectContaining({ type: 'noteOn', sourceId: 'casio' }))
  midi.select('other')
  await Promise.resolve()
  expect(midi.getSnapshot().status).toBe('connected')
  expect(casio.onmidimessage).toBeNull()
  expect(flush).toHaveBeenLastCalledWith('casio')
  other.state = 'disconnected'
  access.onstatechange?.()
  expect(other.onmidimessage).toBeNull()
  expect(midi.getSnapshot().status).toBe('disconnected')
  expect(flush).toHaveBeenLastCalledWith('other')
  other.state = 'connected'
  access.onstatechange?.()
  await Promise.resolve()
  expect(midi.getSnapshot().status).toBe('connected')
  expect(other.open).toHaveBeenCalledTimes(2)
  midi.dispose()
  expect(access.onstatechange).toBeNull()
  expect(other.onmidimessage).toBeNull()
})

it('exposes permission, secure context, and API availability errors', async () => {
  const call = vi.fn()
  const request = vi.fn().mockRejectedValue(new DOMException('Permission refused', 'NotAllowedError'))
  const midi = new WebMidiInput(request, true, call, call)
  await midi.connect('')
  expect(midi.getSnapshot().status).toBe('denied')
  expect(new WebMidiInput(undefined, true, call, call).getSnapshot().status).toBe('unsupported')
  expect(new WebMidiInput(request, false, call, call).getSnapshot().status).toBe('insecure')
})
