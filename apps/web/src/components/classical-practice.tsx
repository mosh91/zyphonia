import { lazy, Suspense, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useParams } from 'react-router'
import { classicalExercise, classicalRepertoire, type ClassicalExcerpt } from '../classical-repertoire'
import { Practice, type PracticeEnvironment } from './practice'

const ClassicalNotation = lazy(() => import('./classical-score'))

export default function ClassicalPractice(environment: PracticeEnvironment) {
  const { excerpt: id } = useParams()
  const excerpt = classicalRepertoire.find(item => item.id === id)
  return excerpt ? <Excerpt key={id} excerpt={excerpt} {...environment} /> : <Navigate to="/learn/songs" replace />
}

function Excerpt({ excerpt, ...environment }: PracticeEnvironment & { excerpt: ClassicalExcerpt }) {
  const { t } = useTranslation()
  const exercise = useMemo(() => classicalExercise(excerpt), [excerpt])
  return <>
    <div className="learn-return"><Link className="text-action" to="/learn/songs">{t('backToSongs')}</Link></div>
    <Practice {...environment} exercise={exercise} title={t(excerpt.title)} intro={t(excerpt.scope)} compact
      beforePractice={<p className="field-help chart-credit">{excerpt.attribution} ·{' '}
        <a className="text-action" href={excerpt.source} target="_blank" rel="noreferrer">{t('chartEdition')}</a>
      </p>}
      renderScore={step => <Suspense fallback={<p role="status">{t('loadingScore')}</p>}>
        <ClassicalNotation excerpt={excerpt} step={step} names={environment.names} />
      </Suspense>} />
  </>
}
