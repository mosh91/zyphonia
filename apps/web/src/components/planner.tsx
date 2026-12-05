import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { calendarDate, localDay, planMinutes, practiceAreas, scheduleReviews, sessionLengths } from '@zyphonia/learning-engine'
import type { Settings } from '@zyphonia/storage'
import { practiceCatalog, type PracticeHistory } from '../practice-catalog'
import { session } from '../session'
import type { UpdateSettings } from './settings'

function useToday() {
  const [today, setToday] = useState(() => localDay(new Date()))
  useEffect(() => {
    let timer: number
    function refresh() {
      window.clearTimeout(timer)
      const now = new Date()
      setToday(localDay(now))
      const midnight = new Date(now)
      midnight.setHours(24, 0, 0, 0)
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime())
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return today
}

export default function Planner({ plan, update, ready }: { plan: Settings['plan']; update: UpdateSettings; ready: boolean }) {
  const { t, i18n } = useTranslation()
  const today = useToday()
  const [history, setHistory] = useState<PracticeHistory>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const subscription = session.store.practiceHistory().subscribe({
      next: setHistory, error: () => setError(true),
    })
    return () => subscription.unsubscribe()
  }, [])

  const catalog = useMemo(() => practiceCatalog(history ?? { attempts: [], songs: [] }, t), [history, t])
  const reviews = useMemo(() => scheduleReviews(history?.attempts ?? [], today,
    new Map([...catalog.values()].map(activity => [activity.id, activity.version]))), [catalog, history, today])
  const due = reviews.filter(review => review.due <= today)
  const upcoming = reviews.filter(review => review.due > today)
  const formatDate = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' })
  const focusOptions = ['balanced', ...practiceAreas] as const
  const blocks = planMinutes(plan.minutes, plan.focus)
  return <>
    <header className="workspace-intro"><h1>{t('planner')}</h1><p>{t('planIntro')}</p></header>
    <div className="planner-layout">
      <section className="learn-section" aria-labelledby="session-plan">
        <h2 id="session-plan">{t('planSession')}</h2>
        <div className="music-controls">
          <label><span id="plan-length">{t('planLength')}</span>
            <select aria-labelledby="plan-length" value={plan.minutes} disabled={!ready} onChange={event => {
              const minutes = sessionLengths[event.currentTarget.selectedIndex]!
              update({ plan: { ...plan, minutes } })
            }}>{sessionLengths.map(minutes => <option key={minutes} value={minutes}>{t('planMinutes', { count: minutes })}</option>)}</select>
          </label>
          <label><span id="plan-focus">{t('planEmphasis')}</span>
            <select aria-labelledby="plan-focus" value={plan.focus} disabled={!ready} onChange={event => {
              const focus = focusOptions[event.currentTarget.selectedIndex]!
              update({ plan: { ...plan, focus } })
            }}>{focusOptions.map(focus => <option key={focus} value={focus}>{t('area_' + focus)}</option>)}</select>
          </label>
        </div>
        <ol className="plan-blocks">
          {blocks.map(({ area, minutes }) => {
            const completed = reviews.find(review => review.lastDay === today && catalog.get(review.exerciseId)?.area === area)
            const review = completed ?? due.find(item => catalog.get(item.exerciseId)?.area === area)
            const activity = review ? catalog.get(review.exerciseId)! : [...catalog.values()].find(item => item.area === area)!
            return <li key={area}>
              <div><span className="plan-area">{t('area_' + area)}</span>
                <Link className="text-action" to={activity.path}>{activity.title}</Link>
                {completed && <span className="plan-status">{t('planPracticed')}</span>}
              </div>
              <span className="mono plan-minutes">{t('planMinutes', { count: minutes })}</span>
            </li>
          })}
        </ol>
        <Link className="text-action" to="/studio">{t('planFree')}</Link>
      </section>
      <section className="learn-section" aria-labelledby="spaced-reviews">
        <h2 id="spaced-reviews">{t('planReviews')}</h2>
        {error ? <p role="alert" className="error-row">{t('storageReadError')}</p>
          : !history ? <p role="status">{t('planLoading')}</p>
          : !reviews.length ? <p className="field-help">{t('planEmpty')}</p>
          : <>
            {due.length > 0 ? <ul className="learn-list">{due.map(review => {
              const activity = catalog.get(review.exerciseId)!
              return <li key={activity.id}>
                <Link className="text-action" to={activity.path}>{activity.title}</Link>
                <p>{review.due === today ? t('planDueToday') : t('planOverdue', { date: formatDate.format(calendarDate(review.due)) })}</p>
              </li>
            })}</ul> : <p className="field-help">{t('planClear')}</p>}
            {upcoming.length > 0 && <details className="practice-tools" open={!due.length}>
              <summary>{t('planUpcoming', { count: upcoming.length })}</summary>
              <ul className="learn-list">{upcoming.map(review => {
                const activity = catalog.get(review.exerciseId)!
                return <li key={activity.id}>
                  <Link className="text-action" to={activity.path}>{activity.title}</Link>
                  <p><time dateTime={calendarDate(review.due).toISOString().slice(0, 10)}>{formatDate.format(calendarDate(review.due))}</time></p>
                </li>
              })}</ul>
            </details>}
          </>}
      </section>
    </div>
  </>
}
