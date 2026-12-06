import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { displayChannel, displayHeartbeatMs, displayTimeoutMs, readDisplayMessage, validDisplayId, type DisplayCue, type DisplayMessage } from '../adapters/performance-display'

type Screen = { cue: DisplayCue } | { status: 'displayWaiting' | 'displayInvalid' | 'displayLost' | 'displayEnded' | 'displayUnsupported' }

function DisplayScreen({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const [screen, setScreen] = useState<Screen>(() => ({ status: validDisplayId(id) ? 'displayWaiting' : 'displayInvalid' }))

  useEffect(() => {
    document.title = `${t('externalDisplay')} · Zyphonia`
  }, [t])

  useEffect(() => {
    if (!validDisplayId(id)) return
    let channel: BroadcastChannel
    try {
      channel = displayChannel(id)
    } catch {
      setScreen({ status: 'displayUnsupported' })
      return
    }
    let lastMessage = performance.now()
    let previous = ''
    let expired = false
    const timeout = window.setInterval(() => {
      if (expired || performance.now() - lastMessage < displayTimeoutMs) return
      expired = true
      previous = ''
      setScreen({ status: 'displayLost' })
    }, 500)
    const heartbeat = window.setInterval(() => {
      if (previous) channel.postMessage({ version: 1, type: 'presence' } satisfies DisplayMessage)
    }, displayHeartbeatMs)
    function disconnect() {
      window.clearInterval(timeout)
      window.clearInterval(heartbeat)
      channel.close()
    }
    channel.onmessage = event => {
      const message = readDisplayMessage(event.data)
      if (message?.type === 'end') {
        disconnect()
        setScreen({ status: 'displayEnded' })
      } else if (message?.type === 'cue') {
        lastMessage = performance.now()
        expired = false
        const cue = message.cue
        const snapshot = JSON.stringify(cue)
        if (snapshot === previous) return
        previous = snapshot
        document.documentElement.lang = cue.language
        document.documentElement.dataset.theme = cue.theme
        if (i18n.language !== cue.language) void i18n.changeLanguage(cue.language)
        setScreen({ cue })
      }
    }
    channel.postMessage({ version: 1, type: 'request' } satisfies DisplayMessage)
    return disconnect
  }, [id, i18n])

  if ('status' in screen) return <main className="external-display external-display-empty">
    <h1>{t('externalDisplay')}</h1>
    <p role="status">{t(screen.status)}</p>
  </main>

  const { cue } = screen
  return <main className="external-display">
    <header className="external-display-header">
      <p>{cue.setlist}</p>
      <p>{t('cuePosition', { current: cue.position, total: cue.total })}</p>
    </header>
    <section className="external-display-cue" aria-labelledby="external-current">
      <h1 id="external-current">{cue.current}</h1>
      {!cue.performing && <p className="external-display-preflight">{t('preflight')}</p>}
      <p role="status" className="sr-only">{t('currentCue', { title: cue.current })}</p>
    </section>
    <footer className="external-display-next">
      {cue.upcoming ? <><p>{t('displayUpcoming')}</p><p>{cue.upcoming}</p></> : <p>{t('displayLastCue')}</p>}
    </footer>
  </main>
}

export default function ExternalDisplay() {
  const [id, setId] = useState(() => window.location.hash.slice(1))

  useEffect(() => {
    const update = () => setId(window.location.hash.slice(1))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  return <DisplayScreen key={id} id={id} />
}
