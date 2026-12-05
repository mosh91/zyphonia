import { ArrowRight, Check, CircleHelp, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { firstExercise, masteryThreshold, patientAccuracy, playPatient, startPatient, type PatientExercise } from '@zyphonia/learning-engine'
import { noteName, type NoteNames } from '@zyphonia/music-engine'
import { type Attempt, type Settings } from '@zyphonia/storage'
import { session } from '../session'
import { Piano } from './piano'
import { Button } from './ui/button'

export type PracticeEnvironment = { settings: Settings; names: NoteNames; reset: number }

type PracticeProps = PracticeEnvironment & {
  exercise?: PatientExercise
  title?: string
  intro?: string
  beforePractice?: ReactNode
  renderScore?: (step: number | undefined) => ReactNode
  repeat?: boolean
  compact?: boolean
  stepLabels?: readonly string[]
  sessionKey?: string
}

export function Practice({ title, intro, beforePractice, sessionKey, ...activity }: PracticeProps) {
  const { t } = useTranslation()
  return <>
    <header className="workspace-intro">
      <h1>{title ?? t('exerciseTitle', { tonic: activity.names === 'latin' ? 'Do' : 'C' })}</h1>
      <p>{intro ?? t('exerciseIntro')}</p>
    </header>
    {beforePractice}
    <PatientPractice key={sessionKey} {...activity} />
  </>
}

function PatientPractice({
  settings, names, reset, exercise = firstExercise, repeat = false, compact = false, stepLabels, renderScore,
}: Omit<PracticeProps, 'title' | 'intro' | 'beforePractice' | 'sessionKey'>) {
  const count = exercise.steps.length
  const { t } = useTranslation()
  const [state, setState] = useState<ReturnType<typeof startPatient>>()
  const [last, setLast] = useState<Attempt>()
  const [result, setResult] = useState<{ attempt: Attempt; status: 'saving' | 'saved' | 'error' }>()
  const active = useRef<ReturnType<typeof startPatient> | undefined>(undefined)

  async function save(attempt: Attempt) {
    setResult({ attempt, status: 'saving' })
    try {
      await session.store.saveAttempt(attempt)
      setResult({ attempt, status: 'saved' })
      setLast(attempt)
    } catch {
      setResult({ attempt, status: 'error' })
    }
  }

  useEffect(() => {
    let mounted = true
    void session.store.latestAttempt(exercise.id, exercise.version).then(attempt => {
      if (mounted) setLast(current => current ?? attempt)
    }, () => { /* The app shell reports local storage access errors. */ })
    const stop = session.router.onAttack((note, held) => {
      if (!active.current) return
      const next = playPatient(exercise.steps, active.current, note, held)
      if (next.feedback === 'complete' && repeat) {
        const initial = startPatient()
        active.current = initial
        setState({ ...initial, feedback: 'correct' })
        return
      }
      active.current = next.feedback === 'complete' ? undefined : next
      setState(next)
      if (next.feedback === 'complete') {
        void save({
          id: crypto.randomUUID(), exerciseId: exercise.id, version: exercise.version,
          createdAt: new Date().toISOString(), errors: next.errors,
          accuracy: patientAccuracy(next.step, next.errors),
        })
      }
    })
    return () => {
      mounted = false
      stop()
    }
  }, [exercise, repeat])

  const pitches = exercise.steps.flat()
  const range = {
    low: Math.min(settings.range.low, ...pitches), high: Math.max(settings.range.high, ...pitches),
  }
  const rangeFallback = range.low !== settings.range.low || range.high !== settings.range.high
  const step = state?.step ?? 0
  const target = state ? exercise.steps[step] : undefined
  const notes = target?.map(pitch => noteName(pitch, names)).join(' + ') ?? ''
  const chord = (target?.length ?? 0) > 1
  const feedback = state?.feedback
  const message = !state ? t('ready')
    : feedback === 'complete' ? t('complete')
    : feedback === 'wrong' ? t('wrong', { notes })
    : feedback === 'correct' ? t(chord ? 'correctChord' : 'correct', { notes })
    : t(chord ? 'waitingChord' : 'waiting', { notes })

  function start() {
    void session.audio.unlock()
    const initial = startPatient()
    active.current = initial
    setState(initial)
    setResult(undefined)
  }

  return (
    <>
      {renderScore?.(state ? step : undefined)}
      <section className="practice" aria-labelledby="practice-title">
        <div className="practice-header">
          <div className="practice-mode"><CircleHelp size={18} aria-hidden="true" /><h2 id="practice-title">{t('patient')}</h2></div>
          <span className="mono">{t('steps', { done: step, total: count })}</span>
        </div>
        <ol className="step-track" aria-label={t('sequence')}>
          {exercise.steps.map((pitches, index) => {
            if (compact && (index < Math.max(0, step - 1) || index > step + 2)) return null
            const label = pitches.map(pitch => noteName(pitch, names)).join(' + ')
            return (
              <li key={index} data-state={index < step ? 'complete' : state && index === step ? 'current' : 'next'} aria-current={state && index === step ? 'step' : undefined}>
                <span className="step-index" aria-hidden="true">{index < step ? <Check size={14} /> : index + 1}</span>
                <span className="step-copy">
                  <span className="step-caption">{stepLabels?.[index] ?? t(pitches.length > 1 ? 'together' : 'step', { number: index + 1 })}</span>
                  <span className="step-notes mono">{label}</span>
                  {index < step && <span className="sr-only">{t('stepDone', { notes: label })}</span>}
                </span>
              </li>
            )
          })}
        </ol>
        <div className="practice-footer">
          <div className="practice-feedback" role="status" data-feedback={feedback}>
            <p>{message}</p>
            {result && <p className="result-detail">{t('result', { accuracy: result.attempt.accuracy })} · {
              result.attempt.accuracy >= masteryThreshold ? t('mastered') : t('practiceMore', { threshold: masteryThreshold })
            }</p>}
            {!state && last && <p className="result-detail">{t('lastResult', { accuracy: last.accuracy })}</p>}
            {result?.status === 'saving' && <p className="result-detail">{t('resultPending')}</p>}
          </div>
          <Button variant={state && feedback !== 'complete' ? 'outline' : 'default'} disabled={result?.status === 'saving' || result?.status === 'error'} onClick={start}>
            {t(!state ? 'start' : feedback === 'complete' ? 'again' : 'restart')}
            {!state ? <ArrowRight data-icon="inline-end" /> : <RotateCcw data-icon="inline-end" />}
          </Button>
        </div>
        {chord && <p className="chord-help">{t(exercise === firstExercise ? 'chordHint' : 'genericChordHint')}</p>}
        {result?.status === 'error' && <div className="error-row">
          <p role="alert">{t('resultSaveError')}</p>
          <Button variant="outline" size="sm" onClick={() => { void save(result.attempt) }}>{t('retrySave')}</Button>
        </div>}
      </section>
      <Piano key={reset} names={names} range={rangeFallback && exercise === firstExercise ? { low: Math.min(48, range.low), high: Math.max(72, range.high) } : range} target={target} exerciseRange={rangeFallback} />
    </>
  )
}
