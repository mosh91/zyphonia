import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { pitchClassName, type NoteNames } from '@zyphonia/music-engine'
import type { LocalStore, Settings, StudioPreset } from '@zyphonia/storage'
import { offlineStatus, supportsOffline } from '../adapters/offline'
import { session } from '../session'
import { DisplayControl } from './display-control'
import { Piano } from './piano'
import { Button } from './ui/button'

type LoadedSetlist = NonNullable<Awaited<ReturnType<LocalStore['loadPerformance']>>>
type PerformanceProps = { settings: Settings; names: NoteNames; reset: number }

function Preflight({ hardware, start }: { hardware: boolean; start: () => void }) {
  const { t } = useTranslation()
  const audio = useSyncExternalStore(session.audio.subscribe, session.audio.getSnapshot)
  const midi = useSyncExternalStore(session.midi.subscribe, session.midi.getSnapshot)
  const supported = supportsOffline()
  const [offline, setOffline] = useState('preflightOfflineChecking')

  useEffect(() => {
    if (!supported) return
    let version = 0
    async function refresh() {
      const request = ++version
      try {
        const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')
        const status = entry ? await offlineStatus(new URL(entry.src).pathname) : undefined
        if (request === version) setOffline(status?.state === 'ready' ? 'preflightOfflineReady' : 'preflightOfflineMissing')
      } catch {
        if (request === version) setOffline('preflightOfflineError')
      }
    }
    void refresh()
    window.addEventListener('focus', refresh)
    return () => { version++; window.removeEventListener('focus', refresh) }
  }, [supported])

  return <section className="performance-preflight" aria-labelledby="preflight-heading">
    <h2 id="preflight-heading">{t('preflight')}</h2>
    <dl>
      <div><dt>{t('preflightAudio')}</dt><dd>{t(hardware ? 'preflightHardware' : audio === 'ready' ? 'preflightAudioReady' : 'preflightAudioLocked')}</dd></div>
      <div><dt>{t('preflightMidi')}</dt><dd>{t(midi.status === 'connected' ? 'preflightMidiReady' : hardware ? 'preflightMidiHardware' : 'preflightMidiMissing')}</dd></div>
      <div><dt>{t('preflightOffline')}</dt><dd role="status">{t(supported ? offline : 'preflightOfflineUnavailable')}
        {supported && offline !== 'preflightOfflineReady' && offline !== 'preflightOfflineChecking' && <>
          {' '}<Link to="/learn/songs/catalog#offline-heading" className="text-action">{t('preflightOpenDownloads')}</Link>
        </>}
      </dd></div>
    </dl>
    <Button onClick={start}><Play aria-hidden="true" />{t('enterPerformance')}</Button>
  </section>
}

function PerformanceBacking({ preset, names }: { preset: StudioPreset; names: NoteNames }) {
  const { t } = useTranslation()
  const state = useSyncExternalStore(session.audio.subscribe, session.audio.getBacking)
  const audio = useSyncExternalStore(session.audio.subscribe, session.audio.getSnapshot)
  const { backing } = preset.studioMix
  const active = state === 'playing' || state === 'starting'
  return <div className="performance-backing">
    <div className="music-actions">
      <Button variant="outline" disabled={audio === 'unlocking' && !active} onClick={() => {
        if (active) session.audio.stopBacking()
        else void session.audio.startBacking(backing)
      }}>{t(active ? 'stopBacking' : 'startBacking')}</Button>
      <p className="field-help">{t('backingDetails', { pattern: t('backing_' + backing.pattern), key: pitchClassName(backing.key, names), bpm: backing.bpm })}</p>
    </div>
    {active && <p className="field-help" role="status">{t(state === 'playing' ? 'backingPlaying' : 'backingStarting')}</p>}
    {state === 'error' && <p className="error-row" role="alert">{t('backingError')}</p>}
  </div>
}

function PerformanceSession({ setlist, settings, names, reset }: PerformanceProps & { setlist: LoadedSetlist }) {
  const { t, i18n } = useTranslation()
  const [running, setRunning] = useState(false)
  const [position, setPosition] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const cue = setlist.cues[position]!
  const nextCue = setlist.cues[position + 1]
  const hardware = settings.audio === 'hardware'

  useLayoutEffect(() => {
    session.router.panic()
    session.audio.setInstrument(cue.preset.instrumentId)
    session.audio.setStudioMix(cue.preset.studioMix, 'immediate')
  }, [cue])
  useLayoutEffect(() => () => {
    session.router.panic()
    session.audio.setStudioMix(undefined, 'immediate')
    session.audio.setInstrument(settings.instrumentId)
  }, [settings.instrumentId])
  useLayoutEffect(() => {
    if (running) heading.current?.focus()
  }, [running])

  function start() {
    session.router.panic()
    void session.audio.unlock()
    setRunning(true)
  }

  return <>
    <div className="learn-return performance-navigation">
      <Link className="text-action" to="/studio/setlists">{t(running ? 'exitPerformance' : 'studioLibrary')}</Link>
      <DisplayControl cue={{ setlist: setlist.title, current: cue.title, upcoming: nextCue?.title ?? null,
        position: position + 1, total: setlist.cues.length, performing: running,
        language: i18n.language === 'es' ? 'es' : 'en', theme: settings.theme }} />
    </div>
    <div className="performance-layout">
      <div className="performance-main">
        <header className="workspace-intro performance-intro">
          <h1 ref={heading} tabIndex={-1}>{running ? cue.title : setlist.title}</h1>
          {running && <p>{setlist.title} · {t('cuePosition', { current: position + 1, total: setlist.cues.length })}</p>}
          <p role="status" className="sr-only">{running ? t('currentCue', { title: cue.title }) : ''}</p>
        </header>
        {running ? <>
          <p className="field-help performance-preset">{t('cueSound')} · {cue.preset.title}</p>
          <div className="performance-controls">
            <Button variant="outline" aria-disabled={position === 0} onClick={() => {
              if (position > 0) setPosition(position - 1)
            }}><ChevronLeft />{t('previousCue')}</Button>
            <Button aria-disabled={!nextCue} onClick={() => {
              if (nextCue) setPosition(position + 1)
            }}>{t('nextCue')}<ChevronRight /></Button>
          </div>
          {nextCue && <p className="field-help performance-next">{t('nextCueName', { title: nextCue.title })}</p>}
          {!hardware && <PerformanceBacking names={names} preset={cue.preset} />}
        </> : <Preflight hardware={hardware} start={start} />}
        <Piano key={`${running}:${position}:${reset}`} names={names} range={settings.range} rangeLink={false} />
      </div>
      <section className="performance-order" aria-labelledby="performance-order-heading">
        <h2 id="performance-order-heading">{t('cueListLabel')}</h2>
        <ol>{setlist.cues.map((item, index) => <li key={item.id} aria-current={position === index ? 'step' : undefined}>
          <span>{item.title}</span><small>{item.preset.title}</small>
        </li>)}</ol>
      </section>
    </div>
  </>
}

function LoadPerformance({ id, ready, ...props }: PerformanceProps & { id: string; ready: boolean }) {
  const { t } = useTranslation()
  const [setlist, setSetlist] = useState<LoadedSetlist | null>()
  const [error, setError] = useState(false)
  useEffect(() => {
    let active = true
    void session.store.loadPerformance(id).then(result => {
      if (active) setSetlist(result ?? null)
    }, () => {
      if (active) setError(true)
    })
    return () => { active = false }
  }, [id])

  if (setlist && ready) return <PerformanceSession setlist={setlist} {...props} />
  return <>
    <div className="learn-return"><Link className="text-action" to="/studio/setlists">{t('studioLibrary')}</Link></div>
    <header className="workspace-intro"><h1>{t('performanceMode')}</h1></header>
    {error || setlist === null ? <p role="alert" className="error-row">{t(error ? 'storageReadError' : 'performanceMissing')}</p>
      : <p role="status">{t('libraryLoading')}</p>}
  </>
}

export default function Performance(props: PerformanceProps & { ready: boolean }) {
  const { id = '' } = useParams()
  return <LoadPerformance key={id} id={id} {...props} />
}
