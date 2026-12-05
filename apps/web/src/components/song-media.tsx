import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { currentMediaCue, maxCueSeconds, validMediaCues, youtubeId } from '@zyphonia/music-engine'
import type { LocalRecordingInfo, MediaTimeline } from '@zyphonia/storage'
import { session } from '../session'
import { Button } from './ui/button'

function mediaTime(seconds: number) {
  const rounded = Math.round(seconds * 100) / 100
  const minutes = Math.floor(rounded / 60)
  const [whole, fraction] = (rounded - minutes * 60).toFixed(2).split('.')
  return `${minutes}:${whole!.padStart(2, '0')}${fraction === '00' ? '' : '.' + fraction}`
}

export function SongMedia({ id, chords, reset }: { id: string; chords: readonly string[]; reset: number }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return <details className="practice-tools" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('mediaSync')}</summary>
    {open && <MediaEditor id={id} chords={chords} reset={reset} />}
  </details>
}

function MediaEditor({ id, chords, reset }: { id: string; chords: readonly string[]; reset: number }) {
  const { t } = useTranslation()
  const [timeline, setTimeline] = useState<MediaTimeline | null>()
  const [recordings, setRecordings] = useState<LocalRecordingInfo[]>([])
  const [sourceKind, setSourceKind] = useState<MediaTimeline['source']['kind']>('local')
  const [recordingId, setRecordingId] = useState('')
  const [link, setLink] = useState('')
  const [chord, setChord] = useState(0)
  const [seconds, setSeconds] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [url, setUrl] = useState<{ id: string; href: string }>()
  const [activeChord, setActiveChord] = useState<number>()
  const [video, setVideo] = useState<{ start: number; revision: number }>()
  const audio = useRef<HTMLAudioElement>(null)

  const source = timeline?.source
  const local = source?.kind === 'local' ? recordings.find(item => item.id === source.recordingId) : undefined
  const trackId = local?.id
  const localUrl = trackId && url?.id === trackId ? url.href : undefined
  const cues = timeline?.cues ?? []
  const chordLabel = (index: number) => t('mediaChordNumber', { number: index + 1, name: chords[index] })

  useEffect(() => {
    let live = true
    void session.store.timelines.get(id).then(saved => {
      if (live) setTimeline(saved ?? null)
    }, () => { if (live) setError('storageReadError') })
    const subscription = session.store.recordings().subscribe({
      next: setRecordings, error: () => setError('storageReadError'),
    })
    return () => { live = false; subscription.unsubscribe() }
  }, [id])

  useEffect(() => {
    if (!trackId) return
    let live = true
    let href: string | undefined
    void session.store.audioLibrary.get(trackId).then(item => {
      if (!live || !item) return
      href = URL.createObjectURL(item.audio)
      setUrl({ id: trackId, href })
    }, () => { if (live) setError('storageReadError') })
    return () => {
      live = false
      if (href) URL.revokeObjectURL(href)
    }
  }, [trackId])

  useEffect(() => {
    const element = audio.current
    return () => { element?.pause() }
  }, [localUrl])

  useEffect(() => {
    audio.current?.pause()
    setVideo(undefined)
  }, [reset])

  async function save(next: MediaTimeline, message: string) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await session.store.transaction('rw', session.store.timelines, async () => {
        const current = await session.store.timelines.get(id)
        if (JSON.stringify(current ?? null) !== JSON.stringify(timeline)) {
          setTimeline(current ?? null)
          throw new Error('Timeline changed in another tab')
        }
        await session.store.timelines.put(next)
      })
      setTimeline(next)
      setNotice(message)
    } catch {
      setError('mediaSaveError')
    } finally {
      setBusy(false)
    }
  }

  function attach() {
    const parsed = sourceKind === 'youtube' ? youtubeId(link) : undefined
    if (sourceKind === 'youtube' && !parsed) {
      setError('mediaLinkInvalid')
      return
    }
    const next: MediaTimeline['source'] = parsed ? { kind: 'youtube', videoId: parsed } : { kind: 'local', recordingId }
    const sameSource = next.kind === 'local'
      ? source?.kind === 'local' && source.recordingId === next.recordingId
      : source?.kind === 'youtube' && source.videoId === next.videoId
    if (sameSource) return
    // A missing local recording can be reattached after restoring a backup.
    const reattach = source?.kind === 'local' && !local && next.kind === 'local'
    const nextDuration = recordings.find(item => item.id === recordingId)?.duration
    const restored = reattach && validMediaCues(cues, chords.length, nextDuration) ? cues : []
    setVideo(undefined)
    setActiveChord(undefined)
    setSeconds('')
    void save({ id, source: next, cues: restored }, 'mediaSourceSaved')
  }

  function add() {
    if (!timeline || !seconds.trim() || (source?.kind === 'local' && !local)) return
    const time = Number(seconds)
    const next = [...cues.filter(cue => cue.chord !== chord), { chord, seconds: time }]
      .sort((a, b) => a.chord - b.chord)
    if ((source?.kind === 'youtube' && !Number.isInteger(time)) || !validMediaCues(next, chords.length, Math.min(local?.duration ?? maxCueSeconds, maxCueSeconds))) {
      setError('mediaCueInvalid')
      return
    }
    void save({ ...timeline, cues: next }, 'mediaCueSaved')
  }

  function showVideo(start: number) {
    setVideo(previous => ({ start: Math.floor(start), revision: (previous?.revision ?? 0) + 1 }))
  }

  const showLocalCue = source?.kind === 'local' && localUrl && activeChord !== undefined
  return <section className="media-sync" aria-label={t('mediaSync')}>
    <p className="field-help">{t('mediaSyncHelp')}</p>
    <form className="music-controls" onSubmit={event => { event.preventDefault(); attach() }}>
      <label>{t('mediaSource')}<select value={sourceKind} onChange={event => setSourceKind(event.currentTarget.value === 'youtube' ? 'youtube' : 'local')}>
        <option value="local">{t('localAudio')}</option>
        <option value="youtube">YouTube</option>
      </select></label>
      {sourceKind === 'local' ? <label><span id="media-recording-label">{t('recordingSelect')}</span><select aria-labelledby="media-recording-label" value={recordingId} required onChange={event => setRecordingId(event.currentTarget.value)}>
        <option value="">{t('mediaChooseRecording')}</option>
        {recordings.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label> : <label>{t('mediaYouTubeLink')}<input value={link} required maxLength={2048} onChange={event => setLink(event.currentTarget.value)} /></label>}
      <Button type="submit" variant="outline" disabled={busy || timeline === undefined || (sourceKind === 'local' && !recordingId)}>
        {t(source ? 'mediaChangeSource' : 'mediaAttach')}
      </Button>
      {source && <p>{t('mediaChangeHelp')}</p>}
    </form>
    {source?.kind === 'local' && !local && <p className="field-help">{t('mediaRecordingMissing')}</p>}
    {local && <p className="field-help">{t('mediaAttachedRecording', { title: local.title })}</p>}
    {localUrl && <audio key={localUrl} className="sync-audio" ref={audio} src={localUrl} controls preload="metadata"
      aria-label={t('recordingPlayer', { title: local?.title })} onError={() => setError('recordingInvalid')}
      onTimeUpdate={event => setActiveChord(currentMediaCue(cues, event.currentTarget.currentTime)?.chord)} />}
    {showLocalCue && <p className="mono">{t('mediaCurrentChord', { chord: chordLabel(activeChord) })}</p>}
    {source?.kind === 'youtube' && <div className="learn-flow">
      <p className="field-help">{t('mediaYouTubePrivacy')}</p>
      <div className="music-actions">
        <Button variant="outline" onClick={() => video ? setVideo(undefined) : showVideo(0)}>
          {t(video ? 'mediaCloseVideo' : 'mediaLoadVideo')}
        </Button>
        <a className="text-action" href={'https://www.youtube.com/watch?v=' + source.videoId} target="_blank" rel="noreferrer">{t('mediaOpenYouTube')}</a>
      </div>
      {video && <iframe key={video.revision} className="sync-video" title={t('mediaVideoTitle')}
        src={`https://www.youtube-nocookie.com/embed/${source.videoId}?start=${video.start}&hl=${t('mediaPlayerLanguage')}`}
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
    </div>}
    {timeline && <form className="music-controls" noValidate onSubmit={event => { event.preventDefault(); add() }}>
      <label>{t('mediaCueChord')}<select value={chord} onChange={event => setChord(Number(event.currentTarget.value))}>
        {chords.map((_, index) => <option value={index} key={index}>{chordLabel(index)}</option>)}
      </select></label>
      <label>{t('mediaCueSeconds')}<input value={seconds} type="number" min={0} step={source?.kind === 'youtube' ? 1 : 'any'}
        onChange={event => setSeconds(event.currentTarget.value)} /></label>
      {localUrl && <Button variant="outline" onClick={() => setSeconds(String(Math.round((audio.current?.currentTime ?? 0) * 100) / 100))}>{t('mediaCaptureTime')}</Button>}
      <Button type="submit" disabled={busy || !seconds.trim() || (source?.kind === 'local' && !local)}>{t('mediaSaveCue')}</Button>
    </form>}
    {cues.length > 0 && <ul className="learn-list sync-cues" aria-label={t('mediaMarkers')}>
      {cues.map(cue => <li key={cue.chord}>
        <Button variant="outline" disabled={!chords[cue.chord] || (source?.kind === 'local' && !localUrl)} onClick={() => {
          if (source?.kind === 'youtube') showVideo(cue.seconds)
          else if (audio.current) audio.current.currentTime = cue.seconds
        }}>{mediaTime(cue.seconds)} · {chordLabel(cue.chord)}</Button>
        <Button variant="ghost" disabled={busy} aria-label={t('mediaRemoveNamed', { chord: chordLabel(cue.chord) })} onClick={() => {
          if (timeline) void save({ ...timeline, cues: cues.filter(item => item.chord !== cue.chord) }, 'mediaCueRemoved')
        }}>{t('mediaRemoveCue')}</Button>
      </li>)}
    </ul>}
    {notice && <p role="status">{t(notice)}</p>}
    {error && <p className="error-row" role="alert">{t(error)}</p>}
  </section>
}
