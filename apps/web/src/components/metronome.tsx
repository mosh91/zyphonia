import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { session } from '../session'
import { Button } from './ui/button'

export function Metronome({ enabled }: { enabled: boolean }) {
  const { t } = useTranslation()
  const [tempo, setTempo] = useState('80')
  const running = useSyncExternalStore(session.audio.subscribe, session.audio.getMetronome)
  const audio = useSyncExternalStore(session.audio.subscribe, session.audio.getSnapshot)
  const bpm = Number(tempo)
  useEffect(() => () => session.audio.stopMetronome(), [])
  return <form className="music-controls" onSubmit={event => {
    event.preventDefault()
    if (running) session.audio.stopMetronome()
    else void session.audio.startMetronome(bpm)
  }}>
    <label>{t('tempoBpm')}<input type="number" min={40} max={220} step={1} required
      value={tempo} disabled={running || !enabled} onChange={event => setTempo(event.currentTarget.value)} /></label>
    <Button type="submit" variant="outline" disabled={!enabled || audio === 'unlocking'}>
      {t(running ? 'stopMetronome' : 'startMetronome')}
    </Button>
    <p role="status">{!enabled ? t('metronomeNeedsSynth') : running ? t('metronomeRunning', { bpm }) : ''}</p>
  </form>
}
