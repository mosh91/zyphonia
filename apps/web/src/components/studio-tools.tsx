import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { encodeMidiTake, instruments, maxTakeMs, MidiTake } from '@zyphonia/music-engine'
import type { SavedMidiTake, Settings } from '@zyphonia/storage'
import { session } from '../session'
import type { UpdateSettings } from './settings'
import { Button } from './ui/button'

type TakeInfo = Pick<SavedMidiTake, 'id' | 'createdAt'> & { duration: number }

export function StudioTools({ settings, ready, update }: { settings: Settings; ready: boolean; update: UpdateSettings }) {
  const { t, i18n } = useTranslation()
  const [takes, setTakes] = useState<TakeInfo[]>([])
  const [recording, setRecording] = useState(false)
  const [saving, setSaving] = useState(false)
  const [retry, setRetry] = useState<SavedMidiTake>()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busyId, setBusyId] = useState('')
  const active = useRef<MidiTake | undefined>(undefined)
  const timer = useRef<number | undefined>(undefined)
  const nextDate = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'medium' })

  const save = useCallback(async (take: SavedMidiTake) => {
    setSaving(true)
    setError('')
    try {
      await session.store.midiTakes.put(take)
      setRetry(undefined)
      setNotice('takeSaved')
    } catch {
      setRetry(take)
      setError('takeSaveError')
    } finally {
      setSaving(false)
    }
  }, [])

  const stop = useCallback((leaving = false) => {
    const take = active.current
    active.current = undefined
    window.clearTimeout(timer.current)
    if (!take) return
    if (!leaving) setRecording(false)
    if (!take.hasNotes) {
      if (!leaving) setNotice('takeEmpty')
      return
    }
    const value = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), events: take.finish(performance.now()) }
    if (leaving) void session.store.midiTakes.put(value).catch(() => {})
    else void save(value)
  }, [save])

  useEffect(() => {
    const unsubscribe = session.router.observeInput({
      receive(event) {
        active.current?.receive(event)
        if (active.current?.full) stop()
      },
      flush(source, id) {
        if (source === undefined) stop()
        else active.current?.flush(performance.now(), source, id)
      },
    })
    const subscription = session.store.listMidiTakes().subscribe({
      next: setTakes, error: () => setError('storageReadError'),
    })
    return () => {
      unsubscribe()
      subscription.unsubscribe()
      stop(true)
    }
  }, [stop])

  function start() {
    if (active.current) return
    setNotice('')
    setError('')
    active.current = new MidiTake(performance.now())
    setRecording(true)
    timer.current = window.setTimeout(() => stop(), maxTakeMs)
  }

  async function download(id: string) {
    setBusyId(id)
    setError('')
    try {
      const take = await session.store.midiTakes.get(id)
      if (!take) throw new Error('Recording missing')
      const data = Uint8Array.from(encodeMidiTake(take.events))
      const url = URL.createObjectURL(new Blob([data], { type: 'audio/midi' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `zyphonia-${take.createdAt.slice(0, 19).replaceAll(':', '-')}.mid`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('takeDownloadError')
    } finally {
      setBusyId('')
    }
  }

  async function remove(id: string) {
    setBusyId(id)
    setError('')
    try {
      await session.store.midiTakes.delete(id)
      setNotice('takeRemoved')
      setConfirm('')
    } catch {
      setError('takeRemoveError')
    } finally {
      setBusyId('')
    }
  }

  return <section className="studio-tools" aria-label={t('studioControls')}>
    <div className="music-controls">
      <label>{t('instrumentSound')}<select value={settings.instrumentId} disabled={!ready || settings.audio === 'hardware'}
        onChange={event => {
          const instrument = instruments.find(item => item.id === event.currentTarget.value)
          if (instrument) update({ instrumentId: instrument.id })
        }}>
        {instruments.map(item => <option key={item.id} value={item.id}>{t('instrument_' + item.id)}</option>)}
      </select></label>
      {recording ? <Button variant="outline" onClick={() => stop()}>{t('stopTakeRecording')}</Button>
        : <Button disabled={!ready || saving || !!retry} onClick={start}>{t('startTakeRecording')}</Button>}
      {retry && <Button variant="outline" disabled={saving} onClick={() => void save(retry)}>{t('retrySave')}</Button>}
    </div>
    <p role="status" className="field-help">{recording ? t('takeRecording') : saving ? t('resultPending') : notice ? t(notice) : ''}</p>
    {error && <p role="alert" className="error-row">{t(error)}</p>}
    {takes.length > 0 && <details className="practice-tools" open>
      <summary>{t('midiTakes', { count: takes.length })}</summary>
      <ul className="learn-list studio-takes">{takes.map(take => <li key={take.id}>
        <p>{nextDate.format(new Date(take.createdAt))} · {t('takeDuration', { seconds: take.duration / 1000 })}</p>
        <div className="music-actions">
          <Button size="sm" variant="outline" disabled={!!busyId} onClick={() => void download(take.id)}>{t('takeDownload')}</Button>
          <Button size="sm" variant="ghost" disabled={!!busyId} onClick={() => setConfirm(take.id)}>{t('takeRemove')}</Button>
        </div>
        {confirm === take.id && <div className="learn-flow">
          <p>{t('takeRemoveConfirm')}</p>
          <div className="music-actions">
            <Button size="sm" disabled={!!busyId} onClick={() => void remove(take.id)}>{t('takeConfirmRemove')}</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirm('')}>{t('cancelBackup')}</Button>
          </div>
        </div>}
      </li>)}</ul>
    </details>}
  </section>
}
