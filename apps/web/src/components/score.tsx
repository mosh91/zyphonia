import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Accidental, Formatter, Renderer, Stave, StaveNote, VexFlow } from 'vexflow/bravura'
import { noteName, type NoteNames } from '@zyphonia/music-engine'

export default function Score({ steps, names }: { steps: readonly (readonly number[])[]; names: NoteNames }) {
  const { t } = useTranslation()
  const element = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const container = element.current
    if (!container) return
    let current = true
    void (async () => {
      // The bravura entry registers its bundled font. Wait for that local face.
      await document.fonts.load('16px Bravura')
      if (!current) return
      VexFlow.setFonts('Bravura')
      const width = 320
      const renderer = new Renderer(container, Renderer.Backends.SVG)
      renderer.resize(width, 124)
      const context = renderer.getContext()
      context.setFillStyle('currentColor')
      context.setStrokeStyle('currentColor')
      const stave = new Stave(8, 4, width - 16).addClef('treble')
      stave.setContext(context).draw()
      const notes = steps.map(pitches => {
        const keys = pitches.map(pitch => noteName(pitch, 'american').toLowerCase().replace('♯', '#').replace(/(-?\d+)$/, '/$1'))
        const note = new StaveNote({ keys, duration: 'q', clef: 'treble' })
        note.setStemStyle({ strokeStyle: 'currentColor', fillStyle: 'currentColor' })
        keys.forEach((key, index) => {
          if (key.includes('#')) note.addModifier(new Accidental('#'), index)
        })
        return note
      })
      Formatter.FormatAndDraw(context, stave, notes)
      container.querySelector('svg')?.setAttribute('preserveAspectRatio', 'xMinYMid meet')
    })().catch(() => { if (current) setFailed(true) })
    return () => { current = false; container.replaceChildren() }
  }, [steps])

  return <figure className="lesson-score">
    <figcaption>{t('staffNotation')}</figcaption>
    {!failed && <div ref={element} aria-hidden="true" data-testid="lesson-notation" />}
    {failed && <p role="status">{t('scoreUnavailable')}</p>}
    <p className="mono">{steps.map(pitches => pitches.map(pitch => noteName(pitch, names)).join(' + ')).join(' · ')}</p>
  </figure>
}
