import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { maxMidiBytes, parseMidiFile, readMidiSource } from '@zyphonia/music-engine'
import type { LocalSong } from '@zyphonia/storage'
import { session } from '../session'
import { Practice, type PracticeEnvironment } from './practice'
import { Button } from './ui/button'

type MidiSong = Extract<LocalSong, { midi: true }>

export function MidiImport({ onSave }: { onSave: (song: MidiSong) => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<MidiSong>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function open(file: File) {
    setBusy(true)
    setDraft(undefined)
    setError(undefined)
    try {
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
      setError('midiFile_invalid')
    } finally {
      setBusy(false)
    }
  }

  async function save(song: MidiSong) {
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

  return <section className="learn-section" aria-labelledby="import-midi">
    <h2 id="import-midi">{t('importMidi')}</h2>
    <p className="field-help">{t('midiFileHelp')}</p>
    <div className="learn-flow">
      <label>{t('midiFile')}<input type="file" accept=".mid,.midi,audio/midi,audio/x-midi" disabled={busy}
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void open(file)
        }} /></label>
      {draft && <form className="learn-flow" onSubmit={event => { event.preventDefault(); void save(draft) }}>
        <label>{t('songTitle')}<input value={draft.title} required maxLength={120} disabled={busy}
          onChange={event => setDraft({ ...draft, title: event.currentTarget.value })} /></label>
        <Button type="submit" disabled={busy || !draft.title.trim()}>{t('saveMidi')}</Button>
      </form>}
      {error && <p role="alert" className="error-row">{t(error)}</p>}
    </div>
  </section>
}

const stepsPerSection = 32

export function MidiSongPractice({ song, close, initialTrack, initialSection, ...environment }: PracticeEnvironment & { song: MidiSong; close: () => void; initialTrack: number; initialSection: number }) {
  const { t } = useTranslation()
  const parsed = useMemo(() => readMidiSource(song.source), [song.source])
  const tracks = 'file' in parsed ? parsed.file.tracks : []
  const playable = (item: typeof tracks[number]) => item.steps.length > 0 && !item.tooWide
  const [track, setTrack] = useState(() => {
    const requested = tracks[initialTrack]
    return requested && playable(requested) ? initialTrack : tracks.findIndex(playable)
  })
  const [section, setSection] = useState(() => Number.isInteger(initialSection) && initialSection >= 0 &&
    initialSection * stepsPerSection < (tracks[track]?.steps.length ?? 0) ? initialSection : 0)
  const steps = tracks[track]?.steps
  const exercise = useMemo(() => ({
    id: `midi:${song.id}:${track}:${section}`, version: 1,
    steps: steps?.slice(section * stepsPerSection, (section + 1) * stepsPerSection) ?? [],
  }), [song.id, track, section, steps])
  return <>
    <div className="learn-return"><Button variant="ghost" onClick={close}>{t('backToSongs')}</Button></div>
    {steps ? <Practice {...environment} exercise={exercise} sessionKey={exercise.id} compact
      title={song.title} intro={t('midiPracticeIntro')}
      beforePractice={<div className="music-controls">
        <label>{t('midiTrack')}<select value={track} onChange={event => { setTrack(Number(event.currentTarget.value)); setSection(0) }}>
          {tracks.map((item, i) => <option key={i} value={i} disabled={!item.steps.length || item.tooWide}>
            {t(item.tooWide ? 'midiTrackWide' : 'midiTrackChoice', { track: i + 1, count: item.steps.length })}
          </option>)}
        </select></label>
        {steps.length > stepsPerSection && <label>{t('midiSection')}<select value={section} onChange={event => setSection(Number(event.currentTarget.value))}>
          {Array.from({ length: Math.ceil(steps.length / stepsPerSection) }, (_, i) => <option key={i} value={i}>
            {t('midiSectionChoice', { from: i * stepsPerSection + 1, to: Math.min((i + 1) * stepsPerSection, steps.length) })}
          </option>)}
        </select></label>}
      </div>} /> : <p role="alert" className="error-row">{t('midiFile_invalid')}</p>}
  </>
}
