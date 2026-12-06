import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { maxBackupBytes, readBackup, type LocalBackup } from '@zyphonia/storage'
import { session } from '../session'
import { Button } from './ui/button'

export function Backup({ ready, restore }: { ready: boolean; restore: (backup: LocalBackup) => Promise<void> }) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<LocalBackup>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()

  async function download() {
    setBusy(true)
    setError(undefined)
    setNotice(undefined)
    try {
      const backup = await session.store.exportBackup()
      const file = new Blob([JSON.stringify(backup)], { type: 'application/json' })
      if (file.size > maxBackupBytes) {
        setError('backupTooLarge')
        return
      }
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = `zyphonia-backup-${backup.createdAt.slice(0, 10)}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('backupExported')
    } catch {
      setError('backupExportError')
    } finally {
      setBusy(false)
    }
  }

  async function open(file: File) {
    setBusy(true)
    setPreview(undefined)
    setError(undefined)
    setNotice(undefined)
    try {
      if (file.size > maxBackupBytes) {
        setError('backupTooLarge')
        return
      }
      const backup = await readBackup(await file.text())
      if (backup) setPreview(backup)
      else setError('backupInvalid')
    } catch {
      setError('backupInvalid')
    } finally {
      setBusy(false)
    }
  }

  async function confirm() {
    if (!preview) return
    setBusy(true)
    setError(undefined)
    try {
      await restore(preview)
      setPreview(undefined)
      setNotice('backupRestored')
    } catch {
      setError('backupRestoreError')
    } finally {
      setBusy(false)
    }
  }

  return <section className="learn-section backup-section" aria-labelledby="backup-heading">
    <h2 id="backup-heading">{t('localBackup')}</h2>
    <p className="field-help">{t('backupDescription')}</p>
    <div className="learn-flow">
      <Button variant="outline" disabled={busy || !ready} onClick={() => { void download() }}>{t('downloadBackup')}</Button>
      <label>{t('chooseBackup')}<input type="file" accept=".json,application/json" disabled={busy || !ready}
        onChange={event => {
          const file = event.currentTarget.files?.[0]
          if (file) void open(file)
          event.currentTarget.value = ''
        }} /></label>
      {preview && <div className="learn-flow chart">
        <p>{t('backupPreview', {
          songs: t('backupSongCount', { count: preview.songs.length }),
          attempts: t('backupAttemptCount', { count: preview.attempts.length }),
        })}</p>
        {(!!preview.presets?.length || !!preview.setlists?.length) && <p>{t('backupPerformanceCount', {
          presets: t('backupPresetCount', { count: preview.presets?.length ?? 0 }),
          setlists: t('backupSetlistCount', { count: preview.setlists?.length ?? 0 }),
        })}</p>}
        <p className="field-help">{t('backupMerge')}</p>
        <div className="music-actions">
          <Button disabled={busy || !ready} onClick={() => { void confirm() }}>{t('restoreBackup')}</Button>
          <Button variant="outline" disabled={busy} onClick={() => setPreview(undefined)}>{t('cancelBackup')}</Button>
        </div>
      </div>}
      {error && <p className="error-row" role="alert">{t(error)}</p>}
      {notice && <p role="status">{t(notice)}</p>}
    </div>
  </section>
}
