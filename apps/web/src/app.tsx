import { BookOpen, HardDrive, PanelLeftClose, PanelLeftOpen, Piano as PianoIcon, Settings as SettingsIcon, Square, Usb, Volume2 } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { defaults, type LocalBackup } from '@zyphonia/storage'
import { TimedPractice } from './components/timed-practice'
import { StudioTools } from './components/studio-tools'
import { StudioMixer } from './components/studio-mixer'
import { Piano } from './components/piano'
import { Backup } from './components/backup'
import { ChordExplorer, Diagnostic, LearnNavigation, Lessons } from './components/learn'
import { SettingsScreen, type UpdateSettings } from './components/settings'
import { Button } from './components/ui/button'
import { systemLanguage } from './i18n'
import { session } from './session'

const Planner = lazy(() => import('./components/planner'))
const LocalAudio = lazy(() => import('./components/local-audio'))
const ClassicalPractice = lazy(() => import('./components/classical-practice'))
const Catalog = lazy(() => import('./components/catalog'))
const Songs = lazy(() => import('./components/songs'))
const StudioLibrary = lazy(() => import('./components/studio-library'))
const Performance = lazy(() => import('./components/performance'))

const navigation = [
  { url: '/learn', key: 'learn', Icon: BookOpen },
  { url: '/studio', key: 'studio', Icon: PianoIcon },
  { url: '/settings', key: 'settings', Icon: SettingsIcon },
] as const

function BrandMark() {
  return (
    <svg viewBox="0 0 40 40" className="brand-mark" aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="#76DBC5" />
      <path d="M9 11h22v4l-8 6h4a3.5 3.5 0 0 1 0 7h-6v5h-4v-9l10-9H9zM9 25h5v8H9z" fill="#101820" />
    </svg>
  )
}

export function App() {
  const { t, i18n } = useTranslation()
  const [settings, setSettings] = useState(defaults)
  const [loaded, setLoaded] = useState(false)
  const [settingsRevision, setSettingsRevision] = useState(0)
  const [restoring, setRestoring] = useState(false)
  const restorePending = useRef(false)
  const [readError, setReadError] = useState(false)
  const [writeError, setWriteError] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [reset, setReset] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const savedSettings = useRef(settings)
  const pendingWrites = useRef(Promise.resolve())
  const location = useLocation()
  const main = useRef<HTMLElement>(null)
  const firstPath = useRef(location.pathname)
  const midi = useSyncExternalStore(session.midi.subscribe, session.midi.getSnapshot)
  const audio = useSyncExternalStore(session.audio.subscribe, session.audio.getSnapshot)
  const names = settings.names === 'language' ? (i18n.language === 'es' ? 'latin' : 'american') : settings.names
  const performanceRoute = location.pathname.startsWith('/studio/performance/')
  const route = navigation.find(item => location.pathname === item.url || location.pathname.startsWith(item.url + '/')) ?? navigation[0]
  const environment = { settings, names, reset }

  useEffect(() => {
    let mounted = true
    void session.store.loadSettings().then(next => {
      if (!mounted) return
      savedSettings.current = next
      session.audio.setEnabled(next.audio !== 'hardware')
      session.audio.setInstrument(next.instrumentId)
      setSettings(next)
    }, () => {
      if (mounted) setReadError(true)
    }).finally(() => {
      if (mounted) setLoaded(true)
    })
    const stop = () => session.router.panic()
    const visibility = () => {
      if (document.hidden) {
        stop()
        setReset(value => value + 1)
      }
    }
    window.addEventListener('blur', stop)
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      mounted = false
      window.removeEventListener('blur', stop)
      window.removeEventListener('pagehide', stop)
      document.removeEventListener('visibilitychange', visibility)
      session.midi.dispose()
      stop()
      session.audio.dispose()
      session.store.close()
    }
  }, [])

  useEffect(() => {
    if (location.pathname !== firstPath.current) {
      firstPath.current = location.pathname
      main.current?.focus()
    }
  }, [location.pathname])

  useEffect(() => {
    const language = settings.language === 'system' ? systemLanguage() : settings.language
    const change = () => {
      document.documentElement.lang = settings.language === 'system' ? systemLanguage() : settings.language
      void i18n.changeLanguage(document.documentElement.lang)
    }
    document.documentElement.lang = language
    void i18n.changeLanguage(language)
    window.addEventListener('languagechange', change)
    return () => window.removeEventListener('languagechange', change)
  }, [settings.language, i18n])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  const update: UpdateSettings = patch => {
    if (restorePending.current) return
    const next = { ...savedSettings.current, ...patch }
    savedSettings.current = next
    setSettings(next)
    if (patch.audio) session.audio.setEnabled(next.audio !== 'hardware')
    if (patch.instrumentId) session.audio.setInstrument(patch.instrumentId)
    pendingWrites.current = pendingWrites.current.then(async () => {
      try {
        await session.store.saveSettings(next)
        setWriteError(false)
      } catch {
        setWriteError(true)
      }
    })
  }

  async function restoreBackup(backup: LocalBackup) {
    restorePending.current = true
    setRestoring(true)
    try {
      await pendingWrites.current
      const next = await session.store.restoreBackup(backup)
      savedSettings.current = next
      session.audio.setEnabled(next.audio !== 'hardware')
      session.audio.setInstrument(next.instrumentId)
      setSettings(next)
      setSettingsRevision(value => value + 1)
      setReadError(false)
      setWriteError(false)
    } finally {
      restorePending.current = false
      setRestoring(false)
    }
  }

  const activeMidi = midi.devices.find(device => device.id === midi.selected)
  const canRetryMidi = ['idle', 'denied', 'midiError', 'empty', 'disconnected'].includes(midi.status)
  const midiMessage = activeMidi && midi.status === 'connected'
    ? (activeMidi.name || t('genericInput')) + ' · ' + t('connected')
    : t(midi.status)
  const stopSound = () => {
    session.router.panic()
    setReset(value => value + 1)
    setAnnouncement(t('stopped'))
  }
  const connectMidi = () => {
    void session.audio.unlock()
    void session.midi.connect(savedSettings.current.midiId)
  }

  return (
    <div className="app-frame" data-collapsed={collapsed} data-performance={performanceRoute}>
      <a className="skip-link" href="#workspace">{t('skip')}</a>
      {!performanceRoute && <aside className="rail">
        <NavLink to="/learn" className="brand" aria-label="Zyphonia">
          <BrandMark />
          <span className="brand-copy"><span>Zyphonia</span><small>{t('tagline')}</small></span>
        </NavLink>
        <nav className="rail-nav" aria-label={t('navigation')}>
          {navigation.map(({ url, key, Icon }) => <NavLink to={url} key={url} title={t(key)}>
            <Icon size={19} aria-hidden="true" /><span>{t(key)}</span>
          </NavLink>)}
        </nav>
        <div className="rail-footer">
          <span className="local-info"><HardDrive size={16} aria-hidden="true" /><span>{t('local')}</span></span>
          <Button variant="stage" size="icon" className="collapse-rail" aria-expanded={!collapsed}
            aria-label={t(collapsed ? 'expandNav' : 'collapseNav')} onClick={() => setCollapsed(value => !value)}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </div>
      </aside>}
      <div className="app-content">
        <header className="topbar">
          {!performanceRoute && <NavLink to="/learn" className="mobile-brand" aria-label="Zyphonia"><BrandMark /></NavLink>}
          <span className="workspace-label">{t(performanceRoute ? 'performanceMode' : route.key)}</span>
          <div className="topbar-actions">
            {canRetryMidi && <Button variant="outline" disabled={!loaded} onClick={connectMidi}>
              <Usb data-icon="inline-start" />{t(midi.status === 'idle' ? 'connect' : 'retryMidi')}
            </Button>}
            {settings.audio !== 'hardware' && (audio === 'ready'
              ? <span className="audio-status" role="status"><Volume2 size={16} aria-hidden="true" />{t('audioReady')}</span>
              : <Button variant="outline" disabled={audio === 'unlocking' || !loaded} onClick={() => { void session.audio.unlock() }}>
                  <Volume2 data-icon="inline-start" />{t(audio === 'unlocking' ? 'enablingAudio' : 'startAudio')}
                </Button>
            )}
            <Button variant="outline" size={performanceRoute ? 'default' : 'icon'} aria-label={t('stop')} title={t('stop')} onClick={stopSound}>
              <Square aria-hidden="true" />{performanceRoute && t('stop')}
            </Button>
          </div>
        </header>
        <main ref={main} tabIndex={-1} id="workspace">
          <div className="device-line">
            <span className="device-status" role="status"><Usb size={16} aria-hidden="true" />{midiMessage}</span>
            {midi.devices.length > 0 && (
              <label className="midi-select">
                <span className="sr-only">{t('midiInput')}</span>
                <select disabled={restoring} value={midi.selected} onChange={event => {
                  const id = event.target.value
                  session.midi.select(id)
                  update({ midiId: id })
                }}>
                  {!activeMidi && <option value={midi.selected} disabled>{t('missingInput')}</option>}
                  {midi.devices.map(device => <option key={device.id} value={device.id}>{device.name || t('genericInput')}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="sr-only" role="status">{announcement}</div>
          {audio === 'audioError' && settings.audio !== 'hardware' && <p className="error-row" role="alert">{t('audioError')}</p>}
          {readError && <p className="error-row" role="alert">{t('storageReadError')}</p>}
          {writeError && <div className="error-row">
            <p role="alert">{t('storageWriteError')}</p>
            <Button variant="outline" size="sm" onClick={() => update({})}>{t('retrySettings')}</Button>
          </div>}
          {location.pathname.startsWith('/learn') && <LearnNavigation />}
          <Routes>
            <Route path="/learn" element={<Lessons lesson="chord" {...environment} />} />
            <Route path="/learn/keyboard" element={<Lessons lesson="keyboard" {...environment} />} />
            <Route path="/learn/reading" element={<Lessons lesson="reading" {...environment} />} />
            <Route path="/learn/timed" element={<TimedPractice key={reset + location.search} {...environment} ready={loaded && !restoring && audio !== 'unlocking'} update={update} />} />
            <Route path="/learn/diagnostic" element={<Diagnostic names={names} />} />
            <Route path="/learn/chords" element={<ChordExplorer {...environment} />} />
            <Route path="/learn/planner" element={<Suspense fallback={<p role="status">{t('planLoading')}</p>}>
              <Planner plan={settings.plan} update={update} ready={loaded && !restoring} />
            </Suspense>} />
            <Route path="/learn/songs/catalog" element={<Suspense fallback={<p role="status">{t('loadingSongs')}</p>}><Catalog /></Suspense>} />
            <Route path="/learn/songs/audio" element={<Suspense fallback={<p role="status">{t('recordingLoading')}</p>}><LocalAudio reset={reset} /></Suspense>} />
            <Route path="/learn/songs/classical/:excerpt" element={<Suspense fallback={<p role="status">{t('loadingScore')}</p>}><ClassicalPractice {...environment} /></Suspense>} />
            <Route path="/learn/songs" element={<Suspense fallback={<p role="status">{t('loadingSongs')}</p>}><Songs {...environment} /></Suspense>} />
            <Route path="/studio" element={<>
              <header className="workspace-intro studio-intro">
                <div><h1>{t('freePlay')}</h1><p>{t('studioIntro')}</p></div>
                <Button asChild variant="outline"><Link to="/studio/setlists">{t('studioLibrary')}</Link></Button>
              </header>
              <StudioTools ready={loaded && !restoring} settings={settings} update={update} />
              <Piano key={reset} range={settings.range} names={names} />
              <StudioMixer ready={loaded && !restoring} settings={settings} names={names} update={update} />
            </>} />
            <Route path="/studio/setlists" element={<Suspense fallback={<p role="status">{t('libraryLoading')}</p>}>
              <StudioLibrary settings={settings} ready={loaded && !restoring} update={update} />
            </Suspense>} />
            <Route path="/studio/performance/:id" element={<Suspense fallback={<p role="status">{t('libraryLoading')}</p>}>
              <Performance {...environment} ready={loaded && !restoring} />
            </Suspense>} />
            <Route path="/settings" element={<>
              <SettingsScreen key={`${loaded}:${settingsRevision}`} ready={loaded && !restoring} settings={settings} names={names} update={update} />
              <Backup ready={loaded && !restoring} restore={restoreBackup} />
            </>} />
            <Route path="*" element={<Navigate to="/learn" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
