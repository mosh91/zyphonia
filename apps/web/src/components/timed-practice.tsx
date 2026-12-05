import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { timedTempos } from '../practice-catalog'
import { useTranslation } from 'react-i18next'
import { calibrationBeats, calibrationBpm, calibrationOffset, countInBeats, finishTimed,
  noteExercise, playTimed, recordTap, startTimed, type TimedTake } from '@zyphonia/learning-engine'
import { noteName } from '@zyphonia/music-engine'
import type { Attempt } from '@zyphonia/storage'
import { session } from '../session'
import { Piano } from './piano'
import { PianoRoll } from './piano-roll'
import type { PracticeEnvironment } from './practice'
import type { UpdateSettings } from './settings'
import { Button } from './ui/button'

const pitches = noteExercise.steps.map(([pitch]) => pitch)
type Mode = 'practice' | 'calibration'
type Run = {
  mode: Mode; firstTarget: number; beatMs: number; offset: number; take: TimedTake
  samples: Map<number, number>
}
type SavedResult = { attempt: Attempt; score: ReturnType<typeof finishTimed>; status: 'saving' | 'saved' | 'error' }

export function TimedPractice({ settings, names, ready, update }: PracticeEnvironment & { ready: boolean; update: UpdateSettings }) {
  const { t } = useTranslation()
  const [query] = useSearchParams()
  const [tempo, setTempo] = useState(() => {
    const bpm = Number(query.get('bpm'))
    return timedTempos.includes(bpm) ? bpm : 80
  })
  const [mode, setMode] = useState<Mode>()
  const [beat, setBeat] = useState(-countInBeats)
  const [notice, setNotice] = useState('')
  const [result, setResult] = useState<SavedResult>()
  const [last, setLast] = useState<Attempt>()
  const run = useRef<Run | undefined>(undefined)
  const generation = useRef(0)
  const frame = useRef(0)
  const panel = useRef<HTMLElement>(null)
  const exerciseId = 'timed-keyboard-' + tempo

  useEffect(() => {
    if (mode && window.matchMedia('(max-width: 700px)').matches) {
      panel.current?.scrollIntoView({ block: 'start' })
    }
  }, [mode])

  function cancel() {
    generation.current++
    run.current = undefined
    cancelAnimationFrame(frame.current)
    session.audio.stopMetronome()
  }
  useEffect(() => {
    let mounted = true
    void session.store.latestAttempt(exerciseId, 1).then(attempt => {
      if (mounted) setLast(attempt)
    }, () => {})
    return () => { mounted = false }
  }, [exerciseId])

  useEffect(() => {
    const unsubscribe = session.router.onAttack((pitch, _held, timestampMs) => {
      const active = run.current
      if (!active) return
      const elapsed = session.audio.inputClockMs(timestampMs) - active.firstTarget
      if (active.mode === 'calibration') recordTap(active.samples, elapsed)
      else active.take = playTimed(pitches, active.take, pitch, elapsed - active.offset, active.beatMs)
    })
    let selected = session.midi.getSnapshot()
    const unsubscribeMidi = session.midi.subscribe(() => {
      const next = session.midi.getSnapshot()
      const disconnected = selected.status === 'connected' && (next.status !== 'connected' || selected.selected !== next.selected)
      selected = next
      if (disconnected && run.current) {
        cancel()
        setMode(undefined)
        setNotice('timedInterrupted')
      }
    })
    const stop = () => {
      cancel()
      setMode(undefined)
    }
    window.addEventListener('blur', stop)
    return () => {
      unsubscribe()
      unsubscribeMidi()
      window.removeEventListener('blur', stop)
      cancel()
    }
  }, [])

  async function save(value: SavedResult) {
    setResult({ ...value, status: 'saving' })
    try {
      await session.store.saveAttempt(value.attempt)
      setResult({ ...value, status: 'saved' })
      setLast(value.attempt)
    } catch {
      setResult({ ...value, status: 'error' })
    }
  }

  async function start(nextMode: Mode) {
    cancel()
    const token = generation.current
    setMode(nextMode)
    setNotice('')
    setResult(undefined)
    setBeat(-countInBeats - 1)
    const bpm = nextMode === 'practice' ? tempo : calibrationBpm
    const length = nextMode === 'practice' ? pitches.length : calibrationBeats
    let origin: number | undefined
    try {
      origin = await session.audio.startMetronome(bpm, { beats: countInBeats + length, silent: settings.audio === 'hardware' })
    } catch { /* Show the same retry action for a blocked or suspended clock. */ }
    if (token !== generation.current) return
    if (origin === undefined) {
      setMode(undefined)
      setNotice('timedClockError')
      return
    }
    const beatMs = 60000 / bpm
    const active: Run = { mode: nextMode, firstTarget: origin + countInBeats * beatMs,
      beatMs, offset: nextMode === 'practice' ? settings.timingOffsetMs : 0, take: startTimed(pitches.length), samples: new Map() }
    run.current = active
    let previousBeat = -countInBeats - 1
    function advance() {
      if (!session.audio.clockRunning() || !session.audio.getMetronome()) {
        cancel()
        setMode(undefined)
        setNotice('timedInterrupted')
        return
      }
      const elapsed = session.audio.clockMs() - active.firstTarget
      const index = Math.floor(elapsed / beatMs)
      if (index !== previousBeat) {
        setBeat(index)
        previousBeat = index
      }
      if (elapsed < (length - 0.5) * beatMs + Math.max(0, active.offset) + 30) {
        frame.current = requestAnimationFrame(advance)
        return
      }
      cancel()
      setMode(undefined)
      if (nextMode === 'calibration') {
        const offset = calibrationOffset(active.samples)
        if (offset !== undefined) update({ timingOffsetMs: offset })
        setNotice(offset === undefined ? 'calibrationRetry' : 'calibrationDone')
      } else {
        const score = finishTimed(active.take)
        void save({ score, status: 'saving', attempt: {
          id: crypto.randomUUID(), exerciseId, version: 1, createdAt: new Date().toISOString(),
          errors: score.errors, accuracy: score.accuracy,
        } })
      }
    }
    document.querySelector<SVGGElement>('.piano-keys [tabindex="0"]')?.focus({ preventScroll: true })
    advance()
  }

  const disabled = !ready || !!mode || result?.status === 'saving' || result?.status === 'error'
  const range = { low: Math.min(settings.range.low, pitches[0]!), high: Math.max(settings.range.high, pitches[pitches.length - 1]!) }
  const currentPitch = mode === 'practice' ? pitches[beat] : undefined
  const cue = !mode ? '' : beat < -countInBeats ? t('timedGetReady')
    : beat < 0 ? t('timedCount', { beat: beat + countInBeats + 1 })
    : mode === 'calibration' ? t('calibrationTap', { beat: Math.min(beat + 1, calibrationBeats) })
    : currentPitch !== undefined ? t('timedCue', { beat: beat + 1, note: noteName(currentPitch, names) }) : ''

  return <div className="timed-workspace" data-running={!!mode}>
    <header className="workspace-intro"><h1>{t('timedTitle')}</h1><p>{t('timedIntro')}</p></header>
    <section ref={panel} className="practice" aria-labelledby="roll-title">
      <h2 id="roll-title">{t('pianoRoll')}</h2>
      <PianoRoll pitches={pitches} names={names} beat={mode === 'practice' ? beat : -1} />
      <div className="music-controls timed-controls">
        <label>{t('tempoBpm')}<select value={tempo} disabled={disabled} onChange={event => {
          setTempo(Number(event.target.value))
          setResult(undefined)
          setLast(undefined)
          setNotice('')
        }}>{timedTempos.map(bpm => <option key={bpm}>{bpm}</option>)}</select></label>
        {mode ? <Button variant="outline" onClick={() => { cancel(); setMode(undefined) }}>{t('stopTake')}</Button>
          : <Button disabled={disabled} onClick={() => void start('practice')}>{t('startTimed')}</Button>}
        <span role="status" className="timed-cue">{cue}</span>
      </div>
      <details className="practice-tools"><summary>{t('timingCalibration', { offset: settings.timingOffsetMs })}</summary>
        <p>{t('calibrationHelp')}</p>
        <div className="music-actions">
          <Button variant="outline" disabled={disabled} onClick={() => void start('calibration')}>{t('startCalibration')}</Button>
          {settings.timingOffsetMs !== 0 && <Button variant="outline" disabled={disabled} onClick={() => {
            update({ timingOffsetMs: 0 })
            setNotice('')
          }}>{t('resetCalibration')}</Button>}
        </div>
      </details>
      <p role="status">{notice && t(notice)}</p>
      {result && <section className="timed-result">
        <h3 aria-live="polite">{t('timedScore', { accuracy: result.score.accuracy })}</h3>
        <ol>{result.score.beats.map((item, i) => <li key={i}>
          <strong>{noteName(pitches[i]!, names)}</strong> {t(item.grade)}
          {(item.grade === 'early' || item.grade === 'late') && 'deltaMs' in item && ` (${item.deltaMs} ms)`}
        </li>)}</ol>
        <p>{t('extraNotes', { count: result.score.extras })}</p>
        {result.status === 'error' && <div className="error-row"><p role="alert">{t('resultSaveError')}</p>
          <Button variant="outline" onClick={() => void save(result)}>{t('retrySave')}</Button></div>}
      </section>}
      {!mode && !result && last && <p>{t('lastTimed', { accuracy: last.accuracy, bpm: tempo })}</p>}
    </section>
    <Piano names={names} range={range} target={currentPitch === undefined ? [] : [currentPitch]}
      exerciseRange={range.low !== settings.range.low || range.high !== settings.range.high} />
  </div>
}
