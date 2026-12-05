import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { maxAbcSize, maxMidiBytes, maxMusicXmlSize, parseAbc, parseMidiFile, readMidiSource } from '@zyphonia/music-engine'
import { parseMusicXmlSource, type LocalSong } from '@zyphonia/storage'
import { session } from '../session'
import { Practice, type PracticeEnvironment } from './practice'
import { Button } from './ui/button'

type NoteSong = Extract<LocalSong, { midi: true } | { abc: true } | { musicxml: true }>

const formats = {
  abc: { heading: 'importAbc', save: 'saveAbc', accept: '.abc,text/vnd.abc' },
  midi: { heading: 'importMidi', save: 'saveMidi', accept: '.mid,.midi,audio/midi,audio/x-midi' },
  musicxml: { heading: 'importMusicXml', save: 'saveMusicXml', accept: '.musicxml,.xml,application/vnd.recordare.musicxml+xml' },
} as const
type Format = keyof typeof formats

export function NoteSongImport({ format, onSave }: { format: Format; onSave: (song: NoteSong) => void }) {
  const { t } = useTranslation()
  const labels = formats[format]
  const [draft, setDraft] = useState<NoteSong>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function open(file: File) {
    setBusy(true)
    setDraft(undefined)
    setError(undefined)
    try {
      if (format !== 'midi') {
        const limit = format === 'abc' ? maxAbcSize * 4 : maxMusicXmlSize
        if (file.size > limit) {
          setError(format + 'File_tooLarge')
          return
        }
        const source = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer())
        const parsed = format === 'abc' ? parseAbc(source) : parseMusicXmlSource(source)
        if ('error' in parsed) {
          setError(format + 'File_' + parsed.error)
          return
        }
        const title = (parsed.title || file.name.replace(/\.(abc|musicxml|xml)$/i, '')).trim().slice(0, 120)
        const draft = { id: crypto.randomUUID(), source, title: title || t(format + 'Untitled'),
          createdAt: new Date().toISOString() }
        setDraft(format === 'abc' ? { ...draft, abc: true } : { ...draft, musicxml: true })
        return
      }
      if (file.size > maxMidiBytes) {
        setError('midiFile_tooLarge')
        return
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      const parsed = parseMidiFile(bytes)
      if ('error' in parsed) {
        setError('midiFile_' + parsed.error)
        return
      }
      const source = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
      setDraft({ id: crypto.randomUUID(), midi: true, source,
        title: file.name.replace(/\.midi?$/i, '').trim().slice(0, 120) || t('midiUntitled'),
        createdAt: new Date().toISOString() })
    } catch {
      setError(format + 'File_invalid')
    } finally {
      setBusy(false)
    }
  }

  async function save(song: NoteSong) {
    setBusy(true)
    setError(undefined)
    try {
      await session.store.saveSong(song)
      onSave(song)
    } catch {
      setError('chartSaveError')
    } finally {
      setBusy(false)
    }
  }

  return <section className="learn-section" aria-labelledby={'import-' + format}>
    <h2 id={'import-' + format}>{t(labels.heading)}</h2>
    <p className="field-help">{t(format + 'FileHelp')}</p>
    <div className="learn-flow">
      <label>{t(format + 'File')}<input type="file" accept={labels.accept} disabled={busy}
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void open(file)
        }} /></label>
      {draft && <form className="learn-flow" onSubmit={event => { event.preventDefault(); void save(draft) }}>
        <label>{t('songTitle')}<input value={draft.title} required maxLength={120} disabled={busy}
          onChange={event => setDraft({ ...draft, title: event.currentTarget.value })} /></label>
        <Button type="submit" disabled={busy || !draft.title.trim()}>{t(labels.save)}</Button>
      </form>}
      {error && <p role="alert" className="error-row">{t(error)}</p>}
    </div>
  </section>
}

const stepsPerSection = 32

export function NoteSongPractice({ song, close, initialTrack, initialSection, ...environment }: PracticeEnvironment & { song: NoteSong; close: () => void; initialTrack: number; initialSection: number }) {
  const { t } = useTranslation()
  const format = song.musicxml ? 'musicxml' : song.abc ? 'abc' : 'midi'
  const tracks = useMemo(() => {
    if (format === 'abc') {
      const parsed = parseAbc(song.source)
      return 'steps' in parsed ? [{ steps: parsed.steps, tooWide: false }] : []
    }
    if (format === 'musicxml') {
      const parsed = parseMusicXmlSource(song.source)
      return 'tracks' in parsed ? parsed.tracks : []
    }
    const parsed = readMidiSource(song.source)
    return 'file' in parsed ? parsed.file.tracks : []
  }, [song.source, format])
  const playable = (item: typeof tracks[number]) => item.steps.length > 0 && !item.tooWide
  const [track, setTrack] = useState(() => {
    const requested = tracks[initialTrack]
    return requested && playable(requested) ? initialTrack : tracks.findIndex(playable)
  })
  const [section, setSection] = useState(() => Number.isInteger(initialSection) && initialSection >= 0 &&
    initialSection * stepsPerSection < (tracks[track]?.steps.length ?? 0) ? initialSection : 0)
  const steps = tracks[track]?.steps
  const exercise = useMemo(() => ({
    id: `${format}:${song.id}:${track}:${section}`, version: 1,
    steps: steps?.slice(section * stepsPerSection, (section + 1) * stepsPerSection) ?? [],
  }), [song.id, track, section, steps, format])
  return <>
    <div className="learn-return"><Button variant="ghost" onClick={close}>{t('backToSongs')}</Button></div>
    {steps ? <Practice {...environment} exercise={exercise} sessionKey={exercise.id} compact
      title={song.title} intro={t(format + 'PracticeIntro')}
      beforePractice={<div className="music-controls">
        {format !== 'abc' && <label>{t(format === 'midi' ? 'midiTrack' : 'musicxmlPart')}<select value={track} onChange={event => { setTrack(Number(event.currentTarget.value)); setSection(0) }}>
          {tracks.map((item, i) => <option key={i} value={i} disabled={!item.steps.length || item.tooWide}>
            {format === 'musicxml'
              ? t(item.tooWide ? 'musicxmlPartWide' : 'musicxmlPartChoice', {
                name: ('name' in item && item.name) || t('musicxmlPartNumber', { number: i + 1 }),
                count: item.steps.length,
              })
              : t(item.tooWide ? 'midiTrackWide' : 'midiTrackChoice', { track: i + 1, count: item.steps.length })}
          </option>)}
        </select></label>}
        {steps.length > stepsPerSection && <label>{t('midiSection')}<select value={section} onChange={event => setSection(Number(event.currentTarget.value))}>
          {Array.from({ length: Math.ceil(steps.length / stepsPerSection) }, (_, i) => <option key={i} value={i}>
            {t('midiSectionChoice', { from: i * stepsPerSection + 1, to: Math.min((i + 1) * stepsPerSection, steps.length) })}
          </option>)}
        </select></label>}
      </div>} /> : <p role="alert" className="error-row">{t(format + 'File_invalid')}</p>}
  </>
}
