import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { downloadOffline, offlineStatus, removeOffline, supportsOffline } from '../adapters/offline'
import { classicalRepertoire } from '../classical-repertoire'
import { repertoire } from '../repertoire'
import { Button } from './ui/button'

type Download = Awaited<ReturnType<typeof offlineStatus>>

function DownloadPanel() {
  const { t, i18n } = useTranslation()
  const supported = supportsOffline()
  const [download, setDownload] = useState<Download>()
  const [busy, setBusy] = useState<'save' | 'remove'>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!supported) return
    let active = true
    async function refresh() {
      try {
        const status = await offlineStatus()
        if (active) setDownload(status)
      } catch {
        if (active) setError('offlineReadError')
      }
    }
    void refresh()
    window.addEventListener('focus', refresh)
    return () => { active = false; window.removeEventListener('focus', refresh) }
  }, [supported])

  async function change(action: 'save' | 'remove') {
    setBusy(action)
    setError('')
    setNotice('')
    try {
      if (action === 'save') await downloadOffline()
      else await removeOffline()
      setDownload(await offlineStatus())
      if (action === 'remove') setNotice('offlineRemoved')
    } catch {
      setError(action === 'save' ? 'offlineSaveError' : 'offlineRemoveError')
    } finally {
      setBusy(undefined)
    }
  }

  const ready = download?.state === 'ready'
  const megabytes = ready ? new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(download.bytes / 1024 ** 2) : ''
  return <section className="learn-section" aria-labelledby="offline-heading">
    <h2 id="offline-heading" tabIndex={-1}>{t('offlineTitle')}</h2>
    <p className="field-help">{t('offlineIntro')}</p>
    <div className="offline-status" role="status">
      {!supported ? t('offlineUnsupported')
        : busy ? t(busy === 'save' ? 'offlineDownloading' : 'offlineRemoving')
        : ready ? t('offlineReady', { size: megabytes })
        : download?.state === 'incomplete' ? t('offlineIncomplete')
        : notice ? t(notice) : ''}
    </div>
    {supported && <div className="music-actions">
      <Button disabled={!!busy} onClick={() => void change('save')}>{t(ready ? 'offlineRefresh' : 'offlineDownload')}</Button>
      {download?.state !== 'empty' && download && <Button variant="outline" disabled={!!busy}
        onClick={() => void change('remove')}>{t('offlineRemove')}</Button>}
    </div>}
    {error && <p role="alert" className="error-row">{t(error)}</p>}
  </section>
}

export default function Catalog() {
  const { t } = useTranslation()
  const groups = [{
    id: 'catalog-hymns', title: 'starterRepertoire', items: repertoire.map(item => ({
      id: item.id, title: item.titleKey, description: item.edition, source: item.credit,
      path: '/learn/songs?' + new URLSearchParams({ song: item.id }),
    })),
  }, {
    id: 'catalog-classical', title: 'classicalRepertoire', items: classicalRepertoire.map(item => ({
      id: item.id, title: item.title, description: item.attribution, source: item.source,
      path: '/learn/songs/classical/' + item.id,
    })),
  }]
  return <>
    <div className="learn-return"><Link className="text-action" to="/learn/songs">{t('backToSongs')}</Link></div>
    <header className="workspace-intro"><h1>{t('catalogTitle')}</h1><p>{t('catalogIntro')}</p></header>
    <a className="text-action offline-jump" href="#offline-heading">{t('offlineTitle')}</a>
    <div className="planner-layout">
      <div>
        {groups.map(group => <section key={group.id} className="learn-section catalog-section" aria-labelledby={group.id}>
          <h2 id={group.id}>{t(group.title)}</h2>
          <ul className="learn-list">{group.items.map(item => <li key={item.id}>
            <Link className="text-action" to={item.path}>{t(item.title)}</Link>
            <p>{item.description} · {t('catalogPublicDomain')}</p>
            <a className="text-action catalog-credit" href={item.source} target="_blank" rel="noreferrer"
              aria-label={t('catalogSource', { title: t(item.title) })}>{t('chartEdition')}</a>
          </li>)}</ul>
        </section>)}
      </div>
      <DownloadPanel />
    </div>
  </>
}
