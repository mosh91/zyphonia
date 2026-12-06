import { performanceNameLimit, setlistCueLimit } from '@zyphonia/storage'

export const externalDisplayPath = '/studio/display'
export const displayHeartbeatMs = 2000
export const displayTimeoutMs = 8000

export type DisplayCue = {
  setlist: string
  current: string
  upcoming: string | null
  position: number
  total: number
  performing: boolean
  language: 'en' | 'es'
  theme: 'system' | 'light' | 'dark'
}

export type DisplayMessage = { version: 1; type: 'request' | 'presence' | 'end' } | { version: 1; type: 'cue'; cue: DisplayCue }

export function validDisplayId(id: string) {
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)
}

export function displayChannel(id: string) {
  return new BroadcastChannel(`zyphonia-performance-v1:${id}`)
}

function validTitle(title: unknown): title is string {
  return typeof title === 'string' && title.trim().length > 0 && title.length <= performanceNameLimit
}

export function readDisplayMessage(value: unknown): DisplayMessage | undefined {
  if (typeof value !== 'object' || value === null) return
  const message = value as Record<string, unknown>
  if (message.version !== 1) return
  if (message.type === 'request' || message.type === 'presence' || message.type === 'end') return { version: 1, type: message.type }
  if (message.type !== 'cue' || typeof message.cue !== 'object' || message.cue === null) return
  const { setlist, current, upcoming, position, total, performing, language, theme } = message.cue as Record<string, unknown>
  if (!validTitle(setlist) || !validTitle(current) || typeof position !== 'number' || typeof total !== 'number' ||
    !Number.isInteger(position) || !Number.isInteger(total) || position < 1 || total < position || total > setlistCueLimit ||
    typeof performing !== 'boolean' || (language !== 'en' && language !== 'es') ||
    (theme !== 'system' && theme !== 'light' && theme !== 'dark')) return
  if (upcoming !== null && !validTitle(upcoming)) return
  if ((position === total) !== (upcoming === null)) return
  return { version: 1, type: 'cue', cue: { setlist, current, upcoming, position, total, performing, language, theme } }
}
