import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { chartShift } from '../practice-catalog'
import { useTranslation } from 'react-i18next'
import { chordName, chordVoicing, maxSongInput, parseSongChart, transposeChord, type NoteNames, type SongChart } from '@zyphonia/music-engine'
import { practiceSection } from '@zyphonia/learning-engine'
import type { LocalSong } from '@zyphonia/storage'
import { classicalRepertoire } from '../classical-repertoire'
import { session } from '../session'
import { repertoire, type RepertoireChart } from '../repertoire'
import { NoteSongImport, NoteSongPractice } from './note-song'
import { SongMedia } from './song-media'
import { Metronome } from './metronome'
import { Practice, type PracticeEnvironment } from './practice'
import { Button } from './ui/button'

const example = (title: string) => `{title: ${title}}\n{key: C}\nC | G | Am | F`

function Chart({ chart, names, shift }: { chart: SongChart; names: NoteNames; shift: number }) {
  const { t } = useTranslation()
  const format = (chord: SongChart['chords'][number]) => chordName(transposeChord(chord, shift), names)
  return <div className="chart">
    {chart.key && <p className="chart-key">{t('chartKey', { key: format(chart.key) })}</p>}
    {chart.lines.map((line, index) => line.section
      ? <p className="chart-section" key={index}>{line.section === 'chorus' || line.section === 'verse' || line.section === 'bridge' ? t(line.section) : line.section}</p>
      : <p className="chart-line" key={index}>{line.parts.map((part, i) => part.chord
        ? <span className="chart-chord mono" key={i}>{format(part.chord)}</span>
        : <span key={i}>{part.text}</span>)}</p>)}
    {!!chart.warnings.length && <details className="chart-warnings">
      <summary>{t('chartWarnings', { count: chart.warnings.length })}</summary>
      <ul>{chart.warnings.map((warning, i) => <li key={i}>{t(`chartWarning_${warning.kind}`, { line: warning.line })}</li>)}</ul>
    </details>}
  </div>
}

export default function Songs(environment: PracticeEnvironment) {
  const { t } = useTranslation()
  const [query, setQuery] = useSearchParams()
  const requested = query.get('song')
  const [loaded, setLoaded] = useState(false)
  const [songs, setSongs] = useState<LocalSong[]>([])
  const [selected, setSelected] = useState<LocalSong | RepertoireChart>()
  const [source, setSource] = useState('')
  const [title, setTitle] = useState('')
  const [preview, setPreview] = useState<SongChart>()
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let current = true
    void session.store.songs.orderBy('createdAt').reverse().toArray().then(list => {
      if (current) setSongs(previous => [...previous, ...list.filter(song => !previous.some(item => item.id === song.id))])
    }, () => { if (current) setError('storageReadError') }).finally(() => { if (current) setLoaded(true) })
    return () => { current = false }
  }, [])

  function changeSource(next: string) {
    setSource(next)
    setPreview(undefined)
    setError(undefined)
  }

  async function chooseFile(file: File) {
    setPending(true)
    setTitle('')
    changeSource('')
    try {
      if (file.size > maxSongInput * 4) {
        setError('chartError_tooLarge')
        return
      }
      changeSource(await file.text())
    } catch {
      setError('chartFileError')
    } finally {
      setPending(false)
    }
  }

  async function save() {
    if (!preview || !title.trim() || pending) return
    const song = { id: crypto.randomUUID(), title: title.trim(), source, createdAt: new Date().toISOString() }
    setPending(true)
    try {
      await session.store.saveSong(song)
      setSongs(previous => [song, ...previous])
      setTitle('')
      changeSource('')
      setSelected(song)
    } catch {
      setError('chartSaveError')
    } finally {
      setPending(false)
    }
  }

  const linked = requested ? repertoire.find(song => song.id === requested) ?? songs.find(song => song.id === requested) : undefined
  const active = selected ?? linked
  function close() {
    setSelected(undefined)
    if (requested) setQuery({})
  }
  if (active && (('midi' in active && active.midi) || ('abc' in active && active.abc) || ('musicxml' in active && active.musicxml))) return <NoteSongPractice key={active.id + query.toString()}
    song={active} close={close} initialTrack={Number(query.get('track') ?? -1)} initialSection={Number(query.get('section') ?? 0)} {...environment} />
  if (active) return <SongPractice key={active.id + ':' + (selected ? 0 : chartShift(query.get('shift')))} song={active} initialShift={selected ? 0 : chartShift(query.get('shift'))}
    close={close} {...environment} />
  if (requested && !loaded) return <p role="status">{t('loadingSongs')}</p>
  return <>
    <header className="workspace-intro"><h1>{t('songs')}</h1><p>{t('songsIntro')}</p></header>
    {requested && !linked && <p role="status">{t('planSongUnavailable')}</p>}
    <div className="learn-return music-actions">
      <Link className="text-action" to="/learn/songs/catalog">{t('catalogTitle')}</Link>
      <Link className="text-action" to="/learn/songs/audio">{t('localAudio')}</Link>
    </div>
    <div className="songs-layout">
      <div>
        {songs.length > 0 && <section className="learn-section" aria-labelledby="saved-songs">
          <h2 id="saved-songs">{t('savedSongs')}</h2>
          <ul className="learn-list">{songs.map(song => <li key={song.id}>
            <button type="button" className="text-action" onClick={() => setSelected(song)}>{song.title}</button>
          </li>)}</ul>
        </section>}
        <section className="learn-section" aria-labelledby="starter-repertoire">
          <h2 id="starter-repertoire">{t('starterRepertoire')}</h2>
          <ul className="learn-list">{repertoire.map(song => <li key={song.id}>
            <button type="button" className="text-action" onClick={() => setSelected(song)}>{t(song.titleKey)}</button>
            <p>{song.tune} · {t('hymnChart')}</p>
          </li>)}</ul>
        </section>
        <section className="learn-section" aria-labelledby="classical-repertoire">
          <h2 id="classical-repertoire">{t('classicalRepertoire')}</h2>
          <ul className="learn-list">{classicalRepertoire.map(excerpt => <li key={excerpt.id}>
            <Link to={`/learn/songs/classical/${excerpt.id}`} className="text-action">{t(excerpt.title)}</Link>
            <p>{excerpt.attribution}</p>
          </li>)}</ul>
        </section>
      </div>
      <section className="learn-section" aria-labelledby="import-song">
        <h2 id="import-song">{t('importSong')}</h2>
        <form className="learn-flow" onSubmit={event => {
          event.preventDefault()
          const result = parseSongChart(source)
          if ('error' in result) {
            setPreview(undefined)
            setError(`chartError_${result.error}`)
            return
          }
          setError(undefined)
          setTitle(title || result.chart.title || '')
          setPreview(result.chart)
        }}>
          <label>{t('chartFile')}<input type="file" accept=".txt,.cho,.chopro,.chordpro,.pro,text/plain"
            disabled={pending} onChange={event => {
              const file = event.currentTarget.files?.[0]
              if (file) void chooseFile(file)
              event.currentTarget.value = ''
            }} /></label>
          <label>{t('chartSource')}
            <textarea rows={6} required value={source} maxLength={maxSongInput} disabled={pending}
              aria-describedby="chart-format" onChange={event => changeSource(event.currentTarget.value)} />
          </label>
          <p id="chart-format" className="field-help">{t('chartFormat')}</p>
          <div className="music-actions">
            <Button type="submit" disabled={pending}>{t('previewChart')}</Button>
            <Button variant="outline" disabled={pending} onClick={() => {
              changeSource(example(t('exampleChart')))
              setTitle(t('exampleChart'))
            }}>{t('loadExample')}</Button>
          </div>
        </form>
        {error && <p className="error-row" role="alert">{t(error)}</p>}
        {preview && <form className="learn-flow chart-preview" onSubmit={event => { event.preventDefault(); void save() }}>
          <label>{t('songTitle')}<input required value={title} maxLength={120} disabled={pending}
            onChange={event => setTitle(event.currentTarget.value)} /></label>
          <Chart chart={preview} names={environment.names} shift={0} />
          <Button type="submit" disabled={pending || !title.trim()}>{t('saveSong')}</Button>
        </form>}
      </section>
    </div>
    {(['midi', 'abc', 'musicxml'] as const).map(format => <NoteSongImport key={format} format={format} onSave={song => {
      setSongs(previous => [song, ...previous])
      setSelected(song)
    }} />)}
  </>
}

function SongPractice({ song, close, initialShift, ...environment }: PracticeEnvironment & { song: LocalSong | RepertoireChart; close: () => void; initialShift: number }) {
  const { t } = useTranslation()
  const builtIn = 'titleKey' in song ? song : undefined
  const title = 'titleKey' in song ? t(song.titleKey) : song.title
  const parsed = useMemo(() => parseSongChart(song.source), [song.source])
  const chart = 'chart' in parsed ? parsed.chart : undefined
  const count = chart?.chords.length ?? 0
  const [shift, setShift] = useState(initialShift)
  const [from, setFrom] = useState('1')
  const [to, setTo] = useState(String(count))
  const [loop, setLoop] = useState<ReturnType<typeof practiceSection>>()
  const [loopError, setLoopError] = useState(false)

  const chords = useMemo(() => {
    const all = chart?.chords ?? []
    return (loop ? all.slice(loop.start, loop.end) : all).map(chord => transposeChord(chord, shift))
  }, [chart, loop, shift])
  const exercise = useMemo(() => ({
    id: `song:${song.id}:${shift}`, version: 1, steps: chords.map(chord => chordVoicing(chord)),
  }), [chords, song.id, shift])

  return <>
    <div className="learn-return"><Button variant="ghost" onClick={close}>{t('backToSongs')}</Button></div>
    {chart ? <Practice sessionKey={`${shift}:${loop?.start}:${loop?.end}`} {...environment}
      exercise={exercise} title={title} intro={t('songPracticeIntro')} repeat={!!loop} compact
      stepLabels={chords.map(chord => chordName(chord, environment.names))}
      beforePractice={<>
        <div className="music-controls">
          <label><span id="transpose-label">{t('transpose')}</span><select aria-labelledby="transpose-label" value={shift} onChange={event => setShift(Number(event.currentTarget.value))}>
            {Array.from({ length: 23 }, (_, i) => i - 11).map(amount => <option key={amount} value={amount}>
              {amount > 0 ? '+' : ''}{amount}
            </option>)}
          </select></label>
        </div>
        <details className="song-chart" open={chart.lines.length <= 5}>
          <summary>{t('chordChart')}</summary>
          <Chart chart={chart} names={environment.names} shift={shift} />
        </details>
        {builtIn && <p className="field-help chart-credit">{t('hymnCredit', { edition: builtIn.edition })}{' '}
          <a className="text-action" href={builtIn.credit} target="_blank" rel="noreferrer">{t('chartEdition')}</a>
        </p>}
        <SongMedia id={song.id} chords={chart.chords.map(chord => chordName(chord, environment.names))} reset={environment.reset} />
        <details className="practice-tools">
          <summary>{t('practiceTools')}</summary>
          <Metronome enabled={environment.settings.audio !== 'hardware'} />
          <form className="music-controls" noValidate onSubmit={event => {
            event.preventDefault()
            const range = practiceSection(count, Number(from), Number(to))
            setLoopError(!range)
            if (range) setLoop(range)
          }}>
            <label>{t('loopFrom')}<input type="number" min={1} max={count} value={from}
              aria-invalid={loopError} onChange={event => setFrom(event.currentTarget.value)} /></label>
            <label>{t('loopTo')}<input type="number" min={1} max={count} value={to}
              aria-invalid={loopError} onChange={event => setTo(event.currentTarget.value)} /></label>
            <Button type="submit" variant="outline">{t('applyLoop')}</Button>
            {loop && <Button variant="outline" onClick={() => { setLoop(undefined); setLoopError(false) }}>{t('clearLoop')}</Button>}
            {loopError && <p className="error-row" role="alert">{t('loopRangeError', { count })}</p>}
          </form>
          {loop && <p role="status" className="field-help">{t('loopActive', { start: loop.start + 1, end: loop.end })}</p>}
        </details>
      </>} /> : <p className="error-row" role="alert">{t('chartError_invalid')}</p>}
  </>
}
