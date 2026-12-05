import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { noteName, type NoteNames } from '@zyphonia/music-engine'

export function PianoRoll({ pitches, names, beat }: { pitches: readonly number[]; names: NoteNames; beat: number }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    function draw() {
      if (!ctx || !el) return
      const width = el.clientWidth
      const height = el.clientHeight
      const scale = window.devicePixelRatio || 1
      el.width = Math.round(width * scale)
      el.height = Math.round(height * scale)
      ctx.scale(scale, scale)
      const left = 54
      const col = (width - left) / pitches.length
      const row = (height - 24) / pitches.length
      // One lane per lesson pitch, highest at the top.
      ctx.font = '12px "JetBrains Mono Variable", monospace'
      pitches.forEach((pitch, index) => {
        const x = left + index * col
        const y = (pitches.length - 1 - index) * row
        ctx.fillStyle = '#bdcfce'
        ctx.fillText(noteName(pitch, names), 9, y + row * 0.68)
        ctx.strokeStyle = '#52666c'
        ctx.beginPath()
        ctx.moveTo(left, y + row)
        ctx.lineTo(width, y + row)
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height - 21)
        ctx.stroke()
        ctx.fillStyle = index === beat ? '#ffbc80' : '#76dbc5'
        ctx.fillRect(x + 3, y + 4, col * 0.77, row - 8)
        ctx.fillStyle = '#f7f7f2'
        ctx.fillText(String(index + 1), x + 4, height - 5)
        if (index === beat) ctx.fillRect(x, 0, 3, height - 20)
      })
    }
    draw()
    let mounted = true
    void document.fonts.load('12px "JetBrains Mono Variable"').then(() => { if (mounted) draw() }, () => {})
    const observer = new ResizeObserver(draw)
    observer.observe(el)
    return () => {
      mounted = false
      observer.disconnect()
    }
  }, [beat, names, pitches])
  return <figure className="timed-roll">
    <canvas ref={canvas} aria-hidden="true" />
    <figcaption>{t('rollSequence', { notes: pitches.map(n => noteName(n, names)).join(' · ') })}</figcaption>
  </figure>
}
