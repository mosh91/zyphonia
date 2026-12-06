import { useId, useLayoutEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { backingPatterns, backingTempo, instruments, keyboardModes, noteName, pitchClassName, validBackingTempo,
  type MixerChannel, type NoteNames, type StudioMix } from '@zyphonia/music-engine'
import type { Settings } from '@zyphonia/storage'
import { session } from '../session'
import type { UpdateSettings } from './settings'
import { Button } from './ui/button'

const splitNotes = Array.from({ length: 127 }, (_, index) => index + 1)
const pitchClasses = Array.from({ length: 12 }, (_, index) => index)

function Level({ name, level, onChange }: { name: string; level: number; onChange: (level: number) => void }) {
  const { i18n } = useTranslation()
  const id = useId()
  const value = new Intl.NumberFormat(i18n.language, { style: 'percent' }).format(level / 100)
  return <div className="studio-level">
    <label htmlFor={id}>{name}</label><span className="studio-level-value" aria-hidden="true">{value}</span>
    <input id={id} type="range" min={0} max={100} value={level} aria-valuetext={value}
      onChange={event => onChange(event.currentTarget.valueAsNumber)} />
  </div>
}

function Channel({ name, value, onChange }: { name: string; value: MixerChannel; onChange: (patch: Partial<MixerChannel>) => void }) {
  const { t } = useTranslation()
  return <div className="studio-channel">
    <Level name={name} level={value.level} onChange={level => onChange({ level })} />
    <label className="studio-mute">
      <input type="checkbox" checked={value.muted} aria-label={t('muteChannel', { name })}
        onChange={event => onChange({ muted: event.currentTarget.checked })} />{t('mute')}
    </label>
  </div>
}

export function StudioMixer({ settings, names, ready, update }: { settings: Settings; names: NoteNames; ready: boolean; update: UpdateSettings }) {
  const { t } = useTranslation()
  const mix = settings.studioMix
  const backing = useSyncExternalStore(session.audio.subscribe, session.audio.getBacking)
  const audioState = useSyncExternalStore(session.audio.subscribe, session.audio.getSnapshot)
  const enabled = ready && settings.audio !== 'hardware'
  const playing = backing === 'playing'
  const starting = backing === 'starting'
  const change = (patch: Partial<StudioMix>) => update({ studioMix: { ...mix, ...patch } })
  const changeBacking = (patch: Partial<StudioMix['backing']>) => change({ backing: { ...mix.backing, ...patch } })

  useLayoutEffect(() => {
    session.audio.setStudioMix(mix)
  }, [mix])
  useLayoutEffect(() => () => session.audio.setStudioMix(), [])

  return <section className="studio-mixer" aria-labelledby="studio-mixer-heading">
    <div className="studio-mixer-heading">
      <h2 id="studio-mixer-heading">{t('studioMixer')}</h2>
      <fieldset className="studio-master" disabled={!enabled}>
        <Level name={t('masterLevel')} level={mix.master} onChange={master => change({ master })} />
      </fieldset>
    </div>
    {ready && settings.audio === 'hardware' && <p className="field-help">{t('mixerNeedsSynth')}</p>}
    <div className="studio-mixer-columns">
      <fieldset className="studio-mixer-group" disabled={!enabled}>
        <legend>{t('keyboardMix')}</legend>
        <div className="studio-mixer-fields">
          <label>{t('keyboardMode')}<select value={mix.mode} onChange={event => {
            const mode = keyboardModes.find(item => item === event.currentTarget.value)
            if (mode) change({ mode })
          }}>
            {keyboardModes.map(mode => <option key={mode} value={mode}>{t('keyboardMode_' + mode)}</option>)}
          </select></label>
          {mix.mode !== 'single' && <label>{t('secondSound')}<select value={mix.secondInstrumentId} onChange={event => {
            const instrument = instruments.find(item => item.id === event.currentTarget.value)
            if (instrument) change({ secondInstrumentId: instrument.id })
          }}>
            {instruments.map(item => <option key={item.id} value={item.id}>{t('instrument_' + item.id)}</option>)}
          </select></label>}
          {mix.mode === 'split' && <label>{t('splitNote')}<select value={mix.splitNote} aria-describedby="studio-split-help"
            onChange={event => change({ splitNote: Number(event.currentTarget.value) })}>
            {splitNotes.map(note => <option key={note} value={note}>{noteName(note, names)}</option>)}
          </select></label>}
        </div>
        {mix.mode === 'split' && <p className="field-help" id="studio-split-help">{t('splitHelp', { note: noteName(mix.splitNote, names) })}</p>}
        <div className="studio-channel-list">
          <Channel name={t('primaryLevel')} value={mix.primary} onChange={patch => change({ primary: { ...mix.primary, ...patch } })} />
          {mix.mode !== 'single' && <Channel name={t('secondaryLevel')} value={mix.secondary}
            onChange={patch => change({ secondary: { ...mix.secondary, ...patch } })} />}
        </div>
      </fieldset>
      <form onSubmit={event => {
        event.preventDefault()
        if (playing || starting) {
          session.audio.stopBacking()
          return
        }
        const bpm = Number(new FormData(event.currentTarget).get('tempo'))
        if (validBackingTempo(bpm)) void session.audio.startBacking({ ...mix.backing, bpm })
      }}>
        <fieldset className="studio-mixer-group" disabled={!enabled}>
          <legend>{t('backingPattern')}</legend>
          <div className="studio-mixer-fields">
            <label>{t('pattern')}<select value={mix.backing.pattern} disabled={playing || starting} onChange={event => {
              const pattern = backingPatterns.find(item => item === event.currentTarget.value)
              if (pattern) changeBacking({ pattern })
            }}>
              {backingPatterns.map(pattern => <option key={pattern} value={pattern}>{t('backing_' + pattern)}</option>)}
            </select></label>
            <label>{t('backingKey')}<select value={mix.backing.key} disabled={playing || starting}
              onChange={event => changeBacking({ key: Number(event.currentTarget.value) })}>
              {pitchClasses.map(key => <option key={key} value={key}>{pitchClassName(key, names)}</option>)}
            </select></label>
            <label>{t('tempoBpm')}<input name="tempo" key={String(ready)} type="number" required
              min={backingTempo.min} max={backingTempo.max} step={1} defaultValue={mix.backing.bpm} disabled={playing || starting}
              onChange={event => {
                const bpm = event.currentTarget.valueAsNumber
                if (validBackingTempo(bpm)) changeBacking({ bpm })
              }} onBlur={event => {
                if (!validBackingTempo(event.currentTarget.valueAsNumber)) event.currentTarget.value = String(mix.backing.bpm)
              }} /></label>
          </div>
          <p className="field-help">{t('backingProgression')}</p>
          <div className="studio-channel-list">
            <Channel name={t('backingLevel')} value={mix.backing} onChange={changeBacking} />
          </div>
          <div className="studio-backing-actions">
            <Button type="submit" variant="outline" disabled={audioState === 'unlocking' && !starting}>
              {t(playing || starting ? 'stopBacking' : 'startBacking')}
            </Button>
            <p className="field-help" role="status">{playing ? t('backingPlaying') : starting ? t('backingStarting') : ''}</p>
          </div>
          {backing === 'error' && <p role="alert" className="error-row">{t('backingError')}</p>}
        </fieldset>
      </form>
    </div>
  </section>
}
