import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Monitor } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { displayChannel, displayHeartbeatMs, displayTimeoutMs, externalDisplayPath, readDisplayMessage, type DisplayCue, type DisplayMessage } from '../adapters/performance-display'
import { Button } from './ui/button'

type DisplayStatus = 'idle' | 'opening' | 'open' | 'closed' | 'blocked' | 'unavailable' | 'unresponsive'
type OpenDisplay = { publish: () => void; end: (closeWindow?: boolean) => void }

export function DisplayControl({ cue }: { cue: DisplayCue }) {
  const { t } = useTranslation()
  const supported = typeof BroadcastChannel === 'function' && typeof crypto.randomUUID === 'function'
  const [status, setStatus] = useState<DisplayStatus>('idle')
  const current = useRef(cue)
  const display = useRef<OpenDisplay | undefined>(undefined)
  const button = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    current.current = cue
    display.current?.publish()
  }, [cue])

  useEffect(() => {
    function pageHide(event: PageTransitionEvent) {
      display.current?.end()
      if (event.persisted) setStatus(state => state === 'open' || state === 'opening' || state === 'unresponsive' ? 'closed' : state)
    }
    window.addEventListener('pagehide', pageHide)
    return () => { window.removeEventListener('pagehide', pageHide); display.current?.end() }
  }, [])

  function open() {
    if (display.current) return
    const id = crypto.randomUUID()
    let channel: BroadcastChannel
    try {
      channel = displayChannel(id)
    } catch {
      setStatus('unavailable')
      return
    }
    let popup: Window | null = null
    try {
      popup = window.open(`${externalDisplayPath}#${id}`, '_blank', 'popup,width=1024,height=700')
    } catch {
      // Treat a browser policy exception the same as a blocked window.
    }
    if (!popup) {
      channel.close()
      setStatus('blocked')
      return
    }
    // The display receives state through its channel and has no access to the controller window.
    popup.opener = null
    const publish = () => channel.postMessage({ version: 1, type: 'cue', cue: current.current } satisfies DisplayMessage)
    let lastSeen = performance.now()
    let connected = false
    channel.onmessage = event => {
      const type = readDisplayMessage(event.data)?.type
      if (type !== 'request' && type !== 'presence') return
      if (type === 'request') publish()
      lastSeen = performance.now()
      if (!connected) {
        connected = true
        setStatus('open')
      }
    }
    const heartbeat = window.setInterval(publish, displayHeartbeatMs)
    const checkWindow = window.setInterval(() => {
      if (popup.closed) {
        display.current?.end()
        setStatus('closed')
      } else if (performance.now() - lastSeen >= displayTimeoutMs) {
        connected = false
        setStatus('unresponsive')
      }
    }, 500)
    display.current = {
      publish,
      end(closeWindow) {
        display.current = undefined
        window.clearInterval(heartbeat)
        window.clearInterval(checkWindow)
        channel.postMessage({ version: 1, type: 'end' } satisfies DisplayMessage)
        channel.close()
        if (closeWindow) popup.close()
      },
    }
    setStatus('opening')
  }

  const active = status === 'open' || status === 'opening' || status === 'unresponsive'
  const message = !supported || status === 'unavailable' ? 'displayUnsupported'
    : status === 'blocked' ? 'displayBlocked' : status === 'closed' ? 'displayClosed'
      : status === 'opening' ? 'displayOpening' : status === 'unresponsive' ? 'displayUnresponsive'
        : status === 'open' ? 'displayOpenHelp' : undefined

  return <div className="display-control">
    <Button ref={button} variant="outline" disabled={!supported} onClick={() => {
      if (!active) open()
      else {
        display.current?.end(true)
        setStatus('closed')
        button.current?.focus()
      }
    }}><Monitor aria-hidden="true" />{t(active ? 'closeDisplay' : 'openDisplay')}</Button>
    <p className="field-help" role="status">{message && t(message)}</p>
  </div>
}
