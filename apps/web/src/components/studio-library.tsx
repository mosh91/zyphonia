import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { performanceNameLimit, setlistCueLimit, type PerformanceLibrary, type PerformanceSetlist, type Settings, type StudioPreset } from '@zyphonia/storage'
import { session } from '../session'
import type { UpdateSettings } from './settings'
import { Button } from './ui/button'

type SetlistEditorProps = {
  initial: PerformanceSetlist
  presets: StudioPreset[]
  busy: boolean
  save: (setlist: PerformanceSetlist) => void
  cancel: () => void
}

function SetlistEditor({ initial, presets, busy, save, cancel }: SetlistEditorProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(initial)
  const { cues } = draft
  const cueValid = (cue: PerformanceSetlist['cues'][number]) => cue.title.trim() && presets.some(preset => preset.id === cue.presetId)

  function changeCue(id: string, patch: Partial<Pick<PerformanceSetlist['cues'][number], 'title' | 'presetId'>>) {
    setDraft(value => ({ ...value, cues: value.cues.map(cue => cue.id === id ? { ...cue, ...patch } : cue) }))
  }

  function moveCue(index: number, next: number) {
    const nextCues = [...cues]
    const [cue] = nextCues.splice(index, 1)
    if (!cue) return
    nextCues.splice(next, 0, cue)
    setDraft({ ...draft, cues: nextCues })
  }

  return <form className="studio-setlist-editor" onSubmit={event => {
    event.preventDefault()
    if (draft.title.trim() && cues.length && cues.every(cueValid)) save(draft)
  }}>
    <label className="settings-field">{t('setlistName')}
      <input autoComplete="off" value={draft.title} required maxLength={performanceNameLimit} autoFocus
        onChange={event => setDraft({ ...draft, title: event.currentTarget.value })} disabled={busy} />
    </label>
    <ol className="studio-cue-editor" aria-label={t('cueListLabel')}>
      {cues.map((cue, index) => {
        const number = index + 1
        return <li key={cue.id}>
          <label className="settings-field">{t('cueName', { number })}
            <input autoComplete="off" value={cue.title} required maxLength={performanceNameLimit} disabled={busy}
              onChange={event => changeCue(cue.id, { title: event.currentTarget.value })} />
          </label>
          <label className="settings-field">{t('cuePreset', { number })}
            <select value={cue.presetId} required disabled={busy} onChange={event => changeCue(cue.id, { presetId: event.currentTarget.value })}>
              {!presets.some(preset => preset.id === cue.presetId) && <option value={cue.presetId} disabled>{t('performanceMissing')}</option>}
              {presets.map(preset => <option key={preset.id} value={preset.id}>{preset.title}</option>)}
            </select>
          </label>
          <div className="studio-cue-buttons">
            <Button size="icon" variant="outline" disabled={busy || index === 0} aria-label={t('cueUp', { number })} onClick={() => moveCue(index, index - 1)}><ArrowUp /></Button>
            <Button size="icon" variant="outline" disabled={busy || number === cues.length} aria-label={t('cueDown', { number })} onClick={() => moveCue(index, index + 1)}><ArrowDown /></Button>
            <Button size="icon" variant="ghost" disabled={busy} aria-label={t('cueRemove', { number })} onClick={() => setDraft({ ...draft, cues: cues.filter(row => row.id !== cue.id) })}><X /></Button>
          </div>
        </li>
      })}
    </ol>
    <div className="music-actions">
      <Button variant="outline" disabled={busy || !presets.length || cues.length >= setlistCueLimit} onClick={() => {
        const preset = presets[0]
        if (preset) setDraft({ ...draft, cues: [...cues, { id: crypto.randomUUID(), title: '', presetId: preset.id }] })
      }}>{t('addCue')}</Button>
      <Button type="submit" disabled={busy || !draft.title.trim() || !cues.length || !cues.every(cueValid)}>{t('saveSetlist')}</Button>
      <Button variant="ghost" disabled={busy} onClick={cancel}>{t('cancelBackup')}</Button>
    </div>
  </form>
}

export default function StudioLibrary({ settings, ready, update }: { settings: Settings; ready: boolean; update: UpdateSettings }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [library, setLibrary] = useState<PerformanceLibrary>()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [presetName, setPresetName] = useState('')
  const presetInput = useRef<HTMLInputElement>(null)
  const [presetEdit, setPresetEdit] = useState<StudioPreset>()
  const [capture, setCapture] = useState(false)
  const [setlistDraft, setSetlistDraft] = useState<PerformanceSetlist>()
  const [remove, setRemove] = useState<{ kind: 'preset' | 'setlist'; id: string; title: string }>()

  useEffect(() => {
    const subscription = session.store.performanceLibrary().subscribe({ next: setLibrary, error: () => setError('storageReadError') })
    return () => subscription.unsubscribe()
  }, [])

  const locked = busy || !ready || !library
  const mix = { instrumentId: settings.instrumentId, studioMix: settings.studioMix }

  async function save(operation: () => Promise<boolean>, success: string, conflict: string, finish: () => void) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (await operation()) {
        finish()
        setNotice(success)
      } else setError(conflict)
    } catch {
      setError('librarySaveError')
    } finally {
      setBusy(false)
    }
  }

  function clearPresetEditor() {
    setPresetEdit(undefined)
    setPresetName('')
    setCapture(false)
  }

  function removalPrompt(kind: 'preset' | 'setlist', id: string) {
    if (remove?.kind !== kind || remove.id !== id) return null
    return <div className="learn-flow studio-remove-prompt">
      <p>{t('confirmPerformanceRemove', { title: remove.title })}</p>
      <div className="music-actions">
        <Button size="sm" variant="outline" disabled={locked} onClick={() => {
          const operation = kind === 'preset' ? () => session.store.removePreset(id) : async () => {
            await session.store.setlists.delete(id)
            return true
          }
          void save(operation, kind === 'preset' ? 'presetRemoved' : 'setlistRemoved', 'presetUsed', () => setRemove(undefined))
        }}>{t('removePerformanceItem')}</Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRemove(undefined)}>{t('cancelBackup')}</Button>
      </div>
    </div>
  }

  return <>
    <div className="learn-return"><Link className="text-action" to="/studio">{t('studioReturn')}</Link></div>
    <header className="workspace-intro"><h1>{t('studioLibrary')}</h1></header>
    {error && <p className="error-row" role="alert">{t(error)}</p>}
    <p className="field-help studio-library-status" role="status">{busy ? t('resultPending') : notice ? t(notice) : !library && !error ? t('libraryLoading') : ''}</p>
    <div className="studio-library">
      <section className="learn-section" aria-labelledby="presets-heading">
        <h2 id="presets-heading">{t('presetsHeading')}</h2>
        <form className="learn-flow" onSubmit={event => {
          event.preventDefault()
          const title = presetName.trim()
          if (!title) return
          const preset = { ...(!presetEdit || capture ? mix : presetEdit), id: presetEdit?.id ?? crypto.randomUUID(), title, updatedAt: new Date().toISOString() }
          void save(() => session.store.savePreset(preset, !!presetEdit), 'presetSaved', 'setlistChanged', clearPresetEditor)
        }}>
          <label>{t('presetName')}<input ref={presetInput} value={presetName} autoComplete="off" required maxLength={performanceNameLimit} disabled={locked}
            onChange={event => setPresetName(event.currentTarget.value)} /></label>
          {presetEdit && <label className="studio-inline-check"><input type="checkbox" checked={capture} disabled={locked}
            onChange={event => setCapture(event.currentTarget.checked)} />{t('presetCapture')}</label>}
          <div className="music-actions">
            <Button type="submit" disabled={locked || !presetName.trim()}>{t(presetEdit ? 'presetUpdate' : 'savePreset')}</Button>
            {presetEdit && <Button variant="ghost" onClick={clearPresetEditor} disabled={busy}>{t('cancelBackup')}</Button>}
          </div>
        </form>
        {library?.presets.length === 0 && <p className="field-help studio-list-empty">{t('presetEmpty')}</p>}
        <ul className="learn-list studio-library-list">{library?.presets.map(preset => <li key={preset.id}>
          <h3>{preset.title}</h3>
          <p>{t('instrument_' + preset.instrumentId)} · {t('keyboardMode_' + preset.studioMix.mode)}</p>
          <div className="music-actions">
            <Button size="sm" variant="outline" disabled={locked} onClick={() => {
              session.router.panic()
              update({ instrumentId: preset.instrumentId, studioMix: preset.studioMix })
              void navigate('/studio')
            }}>{t('presetApply')}</Button>
            <Button size="sm" variant="ghost" disabled={locked} onClick={() => {
              setPresetEdit(preset)
              setPresetName(preset.title)
              setCapture(false)
              presetInput.current?.focus()
            }}>{t('presetEdit')}</Button>
            {!presetEdit && <Button size="sm" variant="ghost" disabled={locked} onClick={() => setRemove({ kind: 'preset', id: preset.id, title: preset.title })}>{t('removePerformanceItem')}</Button>}
          </div>
          {removalPrompt('preset', preset.id)}
        </li>)}</ul>
      </section>
      <section className="learn-section" aria-labelledby="setlists-heading">
        <h2 id="setlists-heading">{t('setlistsHeading')}</h2>
        {setlistDraft && library ? <SetlistEditor key={setlistDraft.id} initial={setlistDraft} presets={library.presets} busy={locked}
          cancel={() => setSetlistDraft(undefined)} save={value => {
            void save(() => session.store.saveSetlist({ ...value, updatedAt: new Date().toISOString() }, !!value.updatedAt),
              'setlistSaved', 'setlistChanged', () => setSetlistDraft(undefined))
          }} /> : <Button disabled={locked || !library?.presets.length} onClick={() => setSetlistDraft({
          id: crypto.randomUUID(), title: '', cues: [], updatedAt: '',
        })}>{t('newSetlist')}</Button>}
        {library?.setlists.length === 0 && !setlistDraft && <p className="field-help studio-list-empty">{t(library.presets.length ? 'setlistEmpty' : 'setlistNeedsPreset')}</p>}
        {!setlistDraft && <ul className="learn-list studio-library-list">{library?.setlists.map(list => <li key={list.id}>
          <h3>{list.title}</h3>
          <p>{t('setlistCues', { count: list.cues.length })}</p>
          <div className="music-actions">
            <Button asChild size="sm" variant="outline"><Link to={`/studio/performance/${list.id}`}>{t('preparePerformance')}</Link></Button>
            <Button size="sm" variant="ghost" disabled={locked} onClick={() => setSetlistDraft(list)}>{t('editSetlist')}</Button>
            <Button size="sm" variant="ghost" disabled={locked} onClick={() => setRemove({ kind: 'setlist', id: list.id, title: list.title })}>{t('removePerformanceItem')}</Button>
          </div>
          {removalPrompt('setlist', list.id)}
        </li>)}</ul>}
      </section>
    </div>
  </>
}
