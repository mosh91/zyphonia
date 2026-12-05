import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isKeyboardRange, keyboardRanges, noteName, type NoteNames } from '@zyphonia/music-engine'
import type { Settings } from '@zyphonia/storage'
import { Button } from './ui/button'

export type UpdateSettings = (patch: Partial<Settings>) => void

export function SettingsScreen({ settings, update, names, ready }: {
  settings: Settings; update: UpdateSettings; names: NoteNames; ready: boolean;
}) {
  const { t } = useTranslation()
  const preset = keyboardRanges.findIndex(range => range.low === settings.range.low && range.high === settings.range.high)
  const [custom, setCustom] = useState(preset < 0)
  const [low, setLow] = useState(String(settings.range.low))
  const [high, setHigh] = useState(String(settings.range.high))
  const [error, setError] = useState(false)
  const languages = ['system', 'en', 'es'] as const
  const themes = ['system', 'light', 'dark'] as const
  const labels = ['language', 'american', 'latin'] as const
  const audio = ['software', 'hardware', 'both'] as const

  return (
    <>
      <header className="workspace-intro">
        <h1>{t('settings')}</h1>
        <p>{t('settingsIntro')}</p>
      </header>
      <div className="settings-sections">
        <section aria-labelledby="appearance">
          <h2 id="appearance">{t('appearance')}</h2>
          <div className="settings-field">
            <label htmlFor="language">{t('language')}</label>
            <select id="language" disabled={!ready} value={settings.language} onChange={event => update({ language: languages[event.currentTarget.selectedIndex] })}>
              <option value="system">{t('system')}</option><option value="en">{t('english')}</option><option value="es">{t('spanish')}</option>
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="theme">{t('theme')}</label>
            <select id="theme" disabled={!ready} value={settings.theme} onChange={event => update({ theme: themes[event.currentTarget.selectedIndex] })}>
              {themes.map(theme => <option key={theme} value={theme}>{t(theme)}</option>)}
            </select>
          </div>
        </section>
        <section aria-labelledby="keyboard-settings">
          <h2 id="keyboard-settings">{t('keyboardSettings')}</h2>
          <div className="settings-field">
            <label htmlFor="note-naming">{t('naming')}</label>
            <select id="note-naming" disabled={!ready} value={settings.names} onChange={event => update({ names: labels[event.currentTarget.selectedIndex] })}>
              {labels.map(label => <option key={label} value={label}>{t(label === 'language' ? 'matchLanguage' : label)}</option>)}
            </select>
          </div>
          <div className="settings-field">
            <label htmlFor="key-range">{t('range')}</label>
            <select id="key-range" disabled={!ready} value={custom || preset < 0 ? 'custom' : preset} onChange={event => {
              const range = keyboardRanges[Number(event.currentTarget.value)]
              setCustom(!range)
              setError(false)
              if (range) update({ range })
              setLow(String((range ?? settings.range).low))
              setHigh(String((range ?? settings.range).high))
            }}>
              {keyboardRanges.map((range, index) => <option key={index} value={index}>
                {t('keys', { count: range.high - range.low + 1 })} · {noteName(range.low, names)}–{noteName(range.high, names)}
              </option>)}
              <option value="custom">{t('custom')}</option>
            </select>
          </div>
          {(custom || preset < 0) && <form className="range-form" noValidate onSubmit={event => {
            event.preventDefault()
            const range = { low: Number(low), high: Number(high) }
            if (!low || !high || !isKeyboardRange(range)) {
              setError(true)
              return
            }
            setError(false)
            update({ range })
          }}>
            <label>{t('lowNote')}
              <input type="number" value={low} min={0} max={127} required disabled={!ready} aria-invalid={error} aria-describedby={error ? 'range-error' : undefined} onChange={event => setLow(event.target.value)} />
            </label>
            <label>{t('highNote')}
              <input type="number" value={high} min={0} max={127} required disabled={!ready} aria-invalid={error} aria-describedby={error ? 'range-error' : undefined} onChange={event => setHigh(event.target.value)} />
            </label>
            <Button variant="outline" type="submit" disabled={!ready}>{t('applyRange')}</Button>
            {error && <p id="range-error" role="alert">{t('rangeError')}</p>}
          </form>}
        </section>
        <section aria-labelledby="sound-settings">
          <h2 id="sound-settings">{t('audioRouting')}</h2>
          <label><span className="sr-only">{t('audioRouting')}</span>
            <select disabled={!ready} value={settings.audio} aria-describedby="audio-routing-help" onChange={event => update({ audio: audio[event.currentTarget.selectedIndex] })}>
              {audio.map(output => <option key={output} value={output}>{t(output)}</option>)}
            </select>
          </label>
          <p id="audio-routing-help">{t(`${settings.audio}Help`)}</p>
        </section>
      </div>
    </>
  )
}
