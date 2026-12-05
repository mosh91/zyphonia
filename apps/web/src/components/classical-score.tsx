import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Accidental, Dot, Formatter, Renderer, Stave, StaveNote, VexFlow, Voice, Beam } from 'vexflow/bravura'
import { noteName, type NoteNames } from '@zyphonia/music-engine'
import type { ClassicalExcerpt, StaffEvent } from '../classical-repertoire'

function writeMeasure(notes: readonly StaffEvent[], offset: number) {
  const accidentalByPitch = new Map<string, string>()
  let attack = offset
  return notes.map(event => {
    const rest = event.pitch === undefined
    const key = rest ? 'b/4' : noteName(event.pitch!, 'american').toLowerCase().replace('♯', '#').replace(/(-?\d+)$/, '/$1')
    const note = new StaveNote({ keys: [key], duration: event.duration + (event.dotted ? 'd' : '') + (rest ? 'r' : ''), clef: 'treble', autoStem: true })
    note.setStemStyle({ strokeStyle: 'currentColor', fillStyle: 'currentColor' })
    if (event.dotted) Dot.buildAndAttach([note], { all: true })
    if (!rest) {
      const spelling = key.replace('#', '')
      const accidental = key.includes('#') ? '#' : 'n'
      if ((accidentalByPitch.get(spelling) ?? 'n') !== accidental) note.addModifier(new Accidental(accidental), 0)
      accidentalByPitch.set(spelling, accidental)
    }
    return { note, index: rest ? undefined : attack++ }
  })
}

export default function ClassicalNotation({ excerpt, step, names }: { excerpt: ClassicalExcerpt; step?: number; names: NoteNames }) {
  const { t } = useTranslation()
  const holder = useRef<HTMLOListElement>(null)
  const [rendered, setRendered] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const panels = [...(holder.current?.querySelectorAll<HTMLDivElement>('[data-staff]') ?? [])]
    let mounted = true
    async function draw() {
      // The bravura entry registers its bundled font. Wait for that local face.
      await document.fonts.load('16px Bravura')
      if (!mounted) return
      VexFlow.setFonts('Bravura')
      let offset = 0
      excerpt.measures.forEach((measure, index) => {
        const panel = panels[index]!
        const width = Math.max(260, 90 + measure.length * 24)
        const renderer = new Renderer(panel, Renderer.Backends.SVG)
        renderer.resize(width, 122)
        const context = renderer.getContext()
        context.setFillStyle('currentColor')
        context.setStrokeStyle('currentColor')
        const stave = new Stave(8, 12, width - 16).addClef('treble')
        if (index === 0) stave.addTimeSignature(excerpt.meter)
        stave.setContext(context).draw()
        const entries = writeMeasure(measure, offset)
        const notes = entries.map(entry => entry.note)
        const voice = new Voice().setStrict(false).addTickables(notes)
        const beams = Beam.generateBeams(notes)
        new Formatter().joinVoices([voice]).formatToStave([voice], stave)
        voice.draw(context, stave)
        for (const beam of beams) beam.setContext(context).draw()
        for (const entry of entries) {
          if (entry.index !== undefined) entry.note.getSVGElement()?.setAttribute('data-reading-step', String(entry.index))
        }
        offset += measure.filter(event => event.pitch !== undefined).length
      })
      setRendered(true)
    }
    void draw().catch(() => { if (mounted) setFailed(true) })
    return () => { mounted = false; for (const panel of panels) panel.replaceChildren() }
  }, [excerpt])

  useEffect(() => {
    for (const note of holder.current?.querySelectorAll('[data-reading-step]') ?? []) {
      note.toggleAttribute('data-score-active', note.getAttribute('data-reading-step') === String(step))
    }
  }, [step, rendered])

  let firstStep = 0
  const activeMeasure = excerpt.measures.findIndex(measure => {
    const nextStep = firstStep + measure.filter(event => event.pitch !== undefined).length
    const includes = step !== undefined && step >= firstStep && step < nextStep
    firstStep = nextStep
    return includes
  })

  return <figure className="classical-score" data-playing={activeMeasure >= 0}>
    <figcaption>{t('staffNotation')}</figcaption>
    {failed && <p role="status">{t('scoreUnavailable')}</p>}
    <ol ref={holder}>
      {excerpt.measures.map((bar, index) => <li key={index} aria-current={index === activeMeasure ? 'step' : undefined}>
        <div data-staff="" aria-hidden="true" hidden={failed} />
        <p className="mono">{bar.filter(event => event.pitch !== undefined).map(event => noteName(event.pitch!, names)).join(' · ')}</p>
      </li>)}
    </ol>
  </figure>
}
