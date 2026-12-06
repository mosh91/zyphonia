import { ArrowUpRight, AudioLines, Pin } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { keyboardLayout, noteName, type KeyboardRange, type MusicSnapshot, type NoteNames } from '@zyphonia/music-engine'
import { observeMusic, session } from '../session'
import { Button } from './ui/button'

const shortcuts = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k']
const accessibleKey = (key: string) => key === 'Enter' || key === ' '

type Props = { range: KeyboardRange; names: NoteNames; target?: readonly number[]; exerciseRange?: boolean; rangeLink?: boolean }

export function Piano({ range, names, target = [], exerciseRange = false, rangeLink = true }: Props) {
  const { t } = useTranslation()
  const { keys, width } = keyboardLayout(range)
  const anchor = range.low <= 60 && range.high >= 67 ? 60
    : Math.min(Math.ceil(range.low / 12), Math.floor(range.high / 12)) * 12
  const [focus, setFocus] = useState(Math.max(range.low, anchor))
  const [latching, setLatching] = useState(false)
  const [stripWidth, setStripWidth] = useState(0)
  const [music, setMusic] = useState<MusicSnapshot>(() => session.router.snapshot())
  const svg = useRef<SVGSVGElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const computer = useRef(new Map<string, number>())
  const pointers = useRef(new Map<number, number>())
  const latched = useRef(new Set<number>())
  const pulses = useRef(new Set<number>())
  const keyboardWidth = Math.max(stripWidth, width * 32)
  const keySize = keyboardWidth / width

  useEffect(() => observeMusic(setMusic), [])
  useEffect(() => {
    const strip = scroller.current
    if (!strip) return
    const observer = new ResizeObserver(() => setStripWidth(strip.clientWidth))
    observer.observe(strip)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const strip = scroller.current
    const anchorKey = svg.current?.querySelector(`[data-note="${Math.max(anchor, range.low)}"]`)
    if (strip && anchorKey && strip.scrollWidth > strip.clientWidth) {
      const offset = anchorKey.getBoundingClientRect().left - strip.getBoundingClientRect().left
      strip.scrollLeft += offset - strip.clientWidth / 4
    }

  }, [anchor, range.low, range.high, stripWidth])

  useEffect(() => {
    const clearInputs = () => {
      computer.current.clear()
      pointers.current.clear()
      latched.current.clear()
      for (const timer of pulses.current) window.clearTimeout(timer)
      pulses.current.clear()
      session.router.flushSource('computer')
      session.router.flushSource('virtual')
    }
    window.addEventListener('blur', clearInputs)
    return () => {
      window.removeEventListener('blur', clearInputs)
      clearInputs()
    }
  }, [anchor, range.low, range.high])

  function press(note: number, source: 'virtual' | 'computer', timestampMs: number) {
    void session.audio.unlock()
    session.play(note, 92, source, timestampMs)
  }

  function releaseComputer() {
    computer.current.clear()
    session.router.flushSource('computer')
  }

  function handleDown(event: KeyboardEvent<SVGGElement>, note: number) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key]
    if (delta !== undefined) {
      event.preventDefault()
      const next = Math.min(range.high, Math.max(range.low, note + delta))
      svg.current?.querySelector<SVGGElement>(`[data-note="${next}"]`)?.focus()
      return
    }
    const shortcut = shortcuts.indexOf(event.key.toLowerCase())
    if (!accessibleKey(event.key) && shortcut < 0) return
    const pitch = accessibleKey(event.key) ? note : anchor + shortcut
    if (pitch < range.low || pitch > range.high) return
    event.preventDefault()
    if (event.repeat || computer.current.has(event.code)) return
    if (latching && accessibleKey(event.key)) {
      toggleNote(pitch, event.timeStamp)
      return
    }
    computer.current.set(event.code, pitch)
    press(pitch, 'computer', event.timeStamp)
  }

  function handleUp(event: KeyboardEvent<SVGGElement>) {
    const pitch = computer.current.get(event.code)
    if (pitch === undefined) return
    event.preventDefault()
    computer.current.delete(event.code)
    session.play(pitch, 0, 'computer')
  }

  function toggleNote(note: number, timestampMs: number) {
    if (latched.current.delete(note)) session.play(note, 0, 'virtual')
    else {
      latched.current.add(note)
      press(note, 'virtual', timestampMs)
    }
  }

  function stopPointer(pointerId: number) {
    const pitch = pointers.current.get(pointerId)
    if (pitch === undefined) return
    pointers.current.delete(pointerId)
    session.play(pitch, 0, 'virtual')
  }

  function toggleLatch() {
    for (const note of latched.current) session.play(note, 0, 'virtual')
    latched.current.clear()
    setLatching(value => !value)
  }

  return (
    <section className="piano" aria-labelledby="piano-title">
      <div className="piano-toolbar">
        <div className="piano-title">
          <AudioLines size={20} aria-hidden="true" />
          <h2 id="piano-title">{t('piano')}</h2>
        </div>
        <div className="piano-tools">
          <Button size="sm" variant="stage" aria-pressed={latching} onClick={toggleLatch}>
            <Pin data-icon="inline-start" /> {t('latch')}
          </Button>
          {rangeLink && <Button asChild size="sm" variant="stage">
            <Link to="/settings" aria-label={t('range') + '. ' + t('rangeLabel', { low: noteName(range.low, names), high: noteName(range.high, names) })}>
              <span className="mono">{noteName(range.low, names)}–{noteName(range.high, names)}</span>
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>}
        </div>
      </div>
      {exerciseRange && <p className="range-notice">{t('rangeFallback')}</p>}
      {latching && <p className="range-notice">{t('latchHint')}</p>}
      <div className="piano-scroll" ref={scroller}>
        <svg
          ref={svg}
          className="piano-keys"
          viewBox={`0 0 ${keyboardWidth} 200`}
          preserveAspectRatio="none"
          style={{ minWidth: width * 32 }}
          role="group"
          aria-label={t('piano')}
          aria-describedby="piano-help"
        >
          {[...keys.filter(key => !key.black), ...keys.filter(key => key.black)].map(key => {
            const state = music.notes.find(note => note.note === key.note)
            const isTarget = target.includes(key.note)
            const keyboardHint = shortcuts[key.note - anchor]?.toUpperCase()
            const showNote = key.note % 12 === 0 || isTarget
            const height = key.black ? 117 : 199
            const midpoint = (key.x + key.width / 2) * keySize
            return (
              <g
                key={key.note}
                role="button"
                tabIndex={(focus >= range.low && focus <= range.high ? focus : Math.max(anchor, range.low)) === key.note ? 0 : -1}
                aria-label={t(isTarget ? 'targetKey' : 'keyLabel', { note: noteName(key.note, names) })}
                aria-pressed={state?.held ?? false}
                data-note={key.note}
                data-kind={key.black ? 'black' : 'white'}
                data-target={isTarget}
                data-active={state?.held ? 'held' : state ? 'sustained' : undefined}
                onFocus={() => setFocus(key.note)}
                onBlur={event => {
                  if (!svg.current?.contains(event.relatedTarget)) releaseComputer()
                }}
                onKeyDown={event => handleDown(event, key.note)}
                onKeyUp={handleUp}
                onPointerDown={event => {
                  if (event.button !== 0) return
                  if (event.pointerType === 'mouse') event.currentTarget.focus()
                  if (latching) return
                  event.currentTarget.setPointerCapture(event.pointerId)
                  pointers.current.set(event.pointerId, key.note)
                  press(key.note, 'virtual', event.timeStamp)
                }}
                onPointerUp={event => stopPointer(event.pointerId)}
                onPointerCancel={event => stopPointer(event.pointerId)}
                onLostPointerCapture={event => stopPointer(event.pointerId)}
                onClick={event => {
                  if (latching) toggleNote(key.note, event.timeStamp)
                  else if (event.detail === 0) {
                    press(key.note, 'virtual', event.timeStamp)
                    const timer = window.setTimeout(() => {
                      pulses.current.delete(timer)
                      session.play(key.note, 0, 'virtual')
                    }, 130)
                    pulses.current.add(timer)
                  }
                }}
              >
                <rect className="key-face" x={key.x * keySize + 0.5} y="0.5" width={key.width * keySize - 1} height={height} rx="3" />
                {isTarget && <path className="target-marker" d={`M ${midpoint - 5} 151 h 10 l -5 -6 Z`} />}
                {showNote && <text x={midpoint} y={key.black ? 85 : keyboardHint ? 171 : 187} textAnchor="middle" aria-hidden="true">
                  {noteName(key.note, names)}
                </text>}
                {keyboardHint && <text className="key-shortcut" x={midpoint} y={key.black ? 102 : 187} textAnchor="middle" aria-hidden="true">
                  {keyboardHint}
                </text>}
              </g>
            )
          })}
        </svg>
      </div>
      <div className="piano-readout">
        <span className="pedal"><span className="pedal-dot" data-active={music.sustain} />{t(music.sustain ? 'sustainOn' : 'sustainOff')}</span>
        <span className="active-notes">
          {music.notes.length === 0 ? t('noNotes') : music.notes.map(note => (
            <span key={note.note} title={t(note.held ? 'held' : 'sustained')}>
              {noteName(note.note, names)} <span className="note-velocity">{t('velocity', { value: note.velocity })}</span>
            </span>
          ))}
        </span>
      </div>
      <p id="piano-help" className="piano-help">{t('focusHint')}</p>
    </section>
  )
}
