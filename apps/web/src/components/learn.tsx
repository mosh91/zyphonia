import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'
import { noteExercise, readingExercise } from '@zyphonia/learning-engine'
import { chordIntervals, chordName, chordVoicing, noteName, pitchClassName, type ChordQuality } from '@zyphonia/music-engine'
import { Piano } from './piano'
import { Practice, type PracticeEnvironment } from './practice'
import { Button } from './ui/button'

const Score = lazy(() => import('./score'))
const lessons = [
  { id: 'keyboard', title: 'keyboardLesson', description: 'keyboardLessonIntro', path: '/learn/keyboard' },
  { id: 'chord', title: 'chordLesson', description: 'chordLessonIntro', path: '/learn' },
  { id: 'reading', title: 'readingLesson', description: 'readingLessonIntro', path: '/learn/reading' },
] as const

export function LearnNavigation() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const onLesson = pathname !== '/learn/chords' && !pathname.startsWith('/learn/songs') && pathname !== '/learn/planner'
  return <nav className="learn-nav" aria-label={t('learnNavigation')}>
    <Link to="/learn" aria-current={onLesson ? 'location' : undefined}>{t('lessons')}</Link>
    <NavLink to="/learn/chords">{t('chordExplorer')}</NavLink>
    <NavLink to="/learn/songs">{t('songs')}</NavLink>
    <NavLink to="/learn/planner">{t('planner')}</NavLink>
  </nav>
}

export function Lessons({ lesson, ...environment }: PracticeEnvironment & { lesson: typeof lessons[number]['id'] }) {
  const { t } = useTranslation()
  const current = lessons.find(item => item.id === lesson)!
  const reading = lesson === 'reading'
  return <>
    <Practice key={lesson} {...environment}
      exercise={reading ? readingExercise : lesson === 'keyboard' ? noteExercise : undefined}
      title={lesson === 'chord' ? undefined : t(current.title)}
      intro={lesson === 'chord' ? undefined : t(current.description)}
      beforePractice={reading && <Suspense fallback={<p role="status">{t('loadingScore')}</p>}>
        <Score steps={readingExercise.steps} names={environment.names} />
      </Suspense>} />
    <section className="learn-section" aria-labelledby="lesson-list">
      <h2 id="lesson-list">{t('lessons')}</h2>
      <ul className="learn-list">{lessons.map(item => <li key={item.id}>
        <NavLink to={item.path} end>{t(item.title)}</NavLink>
        <p>{t(item.description)}</p>
      </li>)}<li><NavLink to="/learn/timed">{t('timedTitle')}</NavLink>
        <p>{t('rollSequence', { notes: noteExercise.steps.map(([pitch]) => noteName(pitch, environment.names)).join(' · ') })}</p>
      </li></ul>
      <Link className="text-action" to="/learn/diagnostic">{t('diagnostic')}</Link>
    </section>
  </>
}

const placements = [
  { prompt: 'diagnosticKeys', choices: ['C4', 'D4', 'E4'], correct: 0, lesson: 'keyboard' },
  { prompt: 'diagnosticChords', choices: ['C4 + D4 + E4', 'C4 + E4 + G4', 'C4 + F4 + G4'], correct: 1, lesson: 'chord' },
  { prompt: 'diagnosticStaff', choices: ['C4', 'D4', 'E4'], correct: 2, lesson: 'reading' },
] as const

export function Diagnostic({ names }: Pick<PracticeEnvironment, 'names'>) {
  const { t } = useTranslation()
  const [suggestion, setSuggestion] = useState<typeof lessons[number]>()
  const choices = new Map(['C4', 'D4', 'E4', 'F4', 'G4'].map((label, i) => [label, noteName([60, 62, 64, 65, 67][i]!, names)]))
  return <>
    <header className="workspace-intro"><h1>{t('diagnostic')}</h1><p>{t('diagnosticIntro')}</p></header>
    <form className="learn-flow" onSubmit={event => {
      event.preventDefault()
      const answers = new FormData(event.currentTarget)
      const firstGap = placements.find(item => answers.get(item.prompt) !== String(item.correct))
      setSuggestion(lessons.find(item => item.id === (firstGap?.lesson ?? 'reading')))
    }}>
      {placements.map(item => <fieldset key={item.prompt}>
        <legend>{t(item.prompt, { tonic: pitchClassName(0, names) })}</legend>
        {item.choices.map((choice, index) => <label className="lesson-answer" key={choice}>
          <input required type="radio" name={item.prompt} value={index} onChange={() => setSuggestion(undefined)} />
          <span className="mono">{choice.replace(/[A-G]4/g, note => choices.get(note) ?? note)}</span>
        </label>)}
      </fieldset>)}
      <Button type="submit">{t('seeSuggestion')}</Button>
      <div role="status">{suggestion && <p>{t('lessonSuggestion')} <Link className="text-action" to={suggestion.path}>{t(suggestion.title)}</Link></p>}</div>
    </form>
  </>
}

const qualities = Object.keys(chordIntervals) as ChordQuality[]

export function ChordExplorer({ settings, names, reset }: PracticeEnvironment) {
  const { t } = useTranslation()
  const [root, setRoot] = useState(0)
  const [quality, setQuality] = useState<ChordQuality>('')
  const [inversion, setInversion] = useState(0)
  const chord = { root, quality }
  const notes = chordVoicing(chord, inversion)
  const range = { low: Math.min(settings.range.low, ...notes), high: Math.max(settings.range.high, ...notes) }

  return <>
    <header className="workspace-intro"><h1>{t('chordExplorer')}</h1><p>{t('explorerIntro')}</p></header>
    <div className="music-controls">
      <label><span id="chord-root-label">{t('rootNote')}</span><select aria-labelledby="chord-root-label" value={root} onChange={event => setRoot(Number(event.currentTarget.value))}>
        {Array.from({ length: 12 }, (_, pitch) => <option key={pitch} value={pitch}>{pitchClassName(pitch, names)}</option>)}
      </select></label>
      <label><span id="chord-quality-label">{t('chordType')}</span><select aria-labelledby="chord-quality-label" value={quality} onChange={event => {
        setQuality(qualities[event.currentTarget.selectedIndex]!)
        setInversion(0)
      }}>
        {qualities.map(type => <option key={type} value={type}>{type === '' ? t('major') : type === 'm' ? t('minor') : type}</option>)}
      </select></label>
      <label><span id="chord-inversion-label">{t('inversion')}</span><select aria-labelledby="chord-inversion-label" value={inversion} onChange={event => setInversion(Number(event.currentTarget.value))}>
        {chordIntervals[quality].map((_, index) => <option key={index} value={index}>
          {index ? t('inversionNumber', { number: index }) : t('rootPosition')}
        </option>)}
      </select></label>
    </div>
    <div className="chord-readout" role="status">
      <strong className="mono">{chordName(chord, names)}</strong>
      <span className="mono">{notes.map(note => noteName(note, names)).join(' + ')}</span>
    </div>
    <Piano key={reset} names={names} range={range} target={notes} />
  </>
}
