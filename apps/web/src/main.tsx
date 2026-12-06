import { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './i18n'
import './index.css'
import { externalDisplayPath } from './adapters/performance-display'

const App = lazy(async () => ({ default: (await import('./app')).App }))
const ExternalDisplay = lazy(() => import('./components/external-display'))
const display = window.location.pathname.replace(/\/$/, '') === externalDisplayPath

createRoot(document.getElementById('root')!).render(<Suspense fallback={null}>
  {display ? <ExternalDisplay /> : <BrowserRouter><App /></BrowserRouter>}
</Suspense>)
