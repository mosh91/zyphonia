import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { LocalRecording, LocalRecordingInfo } from '@zyphonia/storage'
import { audioDuration, localAudioType, maxLocalAudioBytes } from '../adapters/local-audio'
import { session } from '../session'
import { Button } from './ui/button'

function Player({ recording, reset }: { recording: LocalRecording; reset: number }) {
  const { t } = useTranslation()
  const player = useRef<HTMLAudioElement>(null)
  const [url, setUrl] = useState('')
  const [speed, setSpeed] = useState(1)
  const [error, setError] = useState(false)

  useEffect(() => {
    const element = player.current
    const source = URL.createObjectURL(recording.audio)
    setUrl(source)
    return () => {
      element?.pause()
      URL.revokeObjectURL(source)
    }
  }, [recording.audio])
  useEffect(() => { player.current?.pause() }, [reset])
  useEffect(() => {
    const element = player.current
    if (element) element.playbackRate = speed
  }, [speed])

  return <div className="learn-flow audio-player">
    <audio ref={player} controls preload="metadata" src={url || undefined}
      aria-label={t('recordingPlayer', { title: recording.title })} onError={() => setError(true)}
      onLoadedMetadata={event => { event.currentTarget.playbackRate = speed }} />
    <div className="music-controls">
      <label>{t('recordingSpeed')}<select value={speed} disabled={error} onChange={event => setSpeed(Number(event.currentTarget.value))}>
        {[0.5, 0.75, 1, 1.25, 1.5].map(rate => <option key={rate} value={rate}>{t('recordingRate', { rate })}</option>)}
      </select></label>
      {url && <Button asChild variant="outline"><a href={url} download={recording.filename}>{t('recordingDownload')}</a></Button>}
    </div>
    {error && <p className="error-row" role="alert">{t('recordingInvalid')}</p>}
  </div>
}

export default function LocalAudio({ reset }: { reset: number }) {
  const { t } = useTranslation()
  const [recordings, setRecordings] = useState<LocalRecordingInfo[]>()
  const [selected, setSelected] = useState('')
  const [recording, setRecording] = useState<LocalRecording>()
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const upload = useRef<AbortController | undefined>(undefined)

  useEffect(() => {
    const subscription = session.store.recordings().subscribe({
      next: list => {
        setRecordings(list)
        setSelected(id => list.some(item => item.id === id) ? id : list[0]?.id ?? '')
      },
      error: () => setError('storageReadError'),
    })
    return () => {
      subscription.unsubscribe()
      upload.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!selected) return
    let current = true
    void session.store.audioLibrary.get(selected).then(item => {
      if (current) setRecording(item)
    }, () => { if (current) setError('storageReadError') })
    return () => { current = false }
  }, [selected])

  async function importRecording(file: File) {
    const controller = new AbortController()
    upload.current = controller
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (file.size > maxLocalAudioBytes) {
        setError('recordingTooLarge')
        return
      }
      const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
      const type = localAudioType(header)
      if (!type) {
        setError('recordingInvalid')
        return
      }
      const audio = file.slice(0, file.size, type)
      const duration = await audioDuration(audio, controller.signal)
      const filename = file.name
      const item = { audio, duration, filename, id: crypto.randomUUID(),
        title: filename.replace(/\.(mp3|wav)$/i, '').trim().slice(0, 120) || t('recordingUntitled'),
        createdAt: new Date().toISOString() }
      try {
        await session.store.audioLibrary.add(item)
      } catch {
        if (!controller.signal.aborted) setError('recordingSaveFailed')
        return
      }
      if (!controller.signal.aborted) {
        setSelected(item.id)
        setRecording(item)
        setRemoving(false)
        setNotice('recordingSaved')
      }
    } catch {
      if (!controller.signal.aborted) setError('recordingInvalid')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await session.store.audioLibrary.delete(selected)
      setRemoving(false)
      setNotice('recordingRemoved')
    } catch {
      setError('recordingRemoveFailed')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="learn-return"><Link className="text-action" to="/learn/songs">{t('backToSongs')}</Link></div>
    <header className="workspace-intro"><h1>{t('localAudio')}</h1><p>{t('localAudioIntro')}</p></header>
    <div className="planner-layout">
      <section className="learn-section" aria-labelledby="audio-library">
        <h2 id="audio-library">{t('recordingLibrary')}</h2>
        {!recordings && !error && <p role="status">{t('recordingLoading')}</p>}
        {recordings?.length === 0 && <p className="field-help">{t('recordingEmpty')}</p>}
        {!!recordings?.length && <div className="learn-flow">
          <label>{t('recordingSelect')}<select value={selected} disabled={busy} onChange={event => {
            setSelected(event.currentTarget.value)
            setRemoving(false)
            setError('')
            setNotice('')
          }}>{recordings.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          {recording?.id === selected && <Player key={selected} recording={recording} reset={reset} />}
          {!removing ? <Button variant="outline" disabled={busy} onClick={() => setRemoving(true)}>{t('recordingRemove')}</Button>
            : <div className="learn-flow"><p>{t('recordingConfirm')}</p><div className="music-actions">
              <Button disabled={busy} onClick={() => void remove()}>{t('recordingConfirmRemove')}</Button>
              <Button variant="outline" disabled={busy} onClick={() => setRemoving(false)}>{t('cancelBackup')}</Button>
            </div></div>}
        </div>}
      </section>
      <section className="learn-section" aria-labelledby="import-audio">
        <h2 id="import-audio">{t('recordingImport')}</h2>
        <div className="learn-flow">
          <label>{t('recordingFile')}<input type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" disabled={busy}
            onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void importRecording(file)
            }} /></label>
          <p className="field-help">{t('recordingHelp')}</p>
        </div>
      </section>
    </div>
    <p role="status">{notice && t(notice)}</p>
    {error && <p role="alert" className="error-row">{t(error)}</p>}
  </>
}
