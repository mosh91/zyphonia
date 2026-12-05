import { parseChord, type Chord } from './chords'

export const maxSongInput = 32_768
const maxLines = 256
const maxChords = 128

export type ChartPart = { text: string; chord?: Chord }
export type ChartLine = { section?: string; parts: ChartPart[] }
export type ChartWarning = { line: number; kind: 'symbol' | 'directive' | 'ambiguous' }
export type SongChart = {
  title?: string
  key?: Chord
  lines: ChartLine[]
  chords: Chord[]
  warnings: ChartWarning[]
}
type ChartError = 'tooLarge' | 'noChords' | 'invalid'
export type ChartResult = { chart: SongChart } | { error: ChartError }

export function parseSongChart(source: string): ChartResult {
  if (source.length > maxSongInput) return { error: 'tooLarge' }
  if (source.includes('\0') || source.includes('\uFFFD')) return { error: 'invalid' }
  const rows = source.replace(/^\uFEFF/, '').split(/\r\n?|\n/)
  if (rows.length > maxLines) return { error: 'tooLarge' }
  const chart: SongChart = { lines: [], chords: [], warnings: [] }
  for (const [index, row] of rows.entries()) {
    const trimmed = row.trim()
    if (!trimmed || trimmed.startsWith('# ')) continue
    const warn = (kind: ChartWarning['kind']) => chart.warnings.push({ line: index + 1, kind })
    const directive = /^\{([\w-]+)(?:\s*:\s*(.*?))?\}$/.exec(trimmed)
    if (directive) {
      const command = directive[1]?.toLowerCase()
      const value = directive[2]?.trim()
      if (command === 'title' || command === 't') {
        chart.title ??= value?.slice(0, 120) || undefined
      } else if (command === 'key') {
        const key = value && parseChord(value)
        if (key && key.bass === undefined && (key.quality === '' || key.quality === 'm')) chart.key = key
        else warn('directive')
      } else if (command === 'start_of_chorus' || command === 'soc' || command === 'start_of_verse' || command === 'sov') {
        chart.lines.push({ section: value || (command === 'start_of_verse' || command === 'sov' ? 'verse' : 'chorus'), parts: [] })
      } else if (!['end_of_chorus', 'eoc', 'end_of_verse', 'eov', 'artist', 'subtitle', 'st'].includes(command ?? '')) {
        warn('directive')
      }
      continue
    }
    if (trimmed.startsWith('{')) {
      warn('directive')
      continue
    }
    if (/^\[(verse|chorus|bridge)(?:\s+\d+)?\]$/i.test(trimmed)) {
      const section = trimmed.slice(1, -1)
      chart.lines.push({ section: section.toLowerCase(), parts: [] })
      continue
    }
    const parts: ChartPart[] = []
    if (row.includes('[') || row.includes(']')) {
      let cursor = 0
      let unsupported = false
      for (const match of row.matchAll(/\[([^\]]{1,32})\]/g)) {
        const prefix = row.slice(cursor, match.index)
        if (prefix) parts.push({ text: prefix })
        if (prefix.includes('[') || prefix.includes(']')) unsupported = true
        const chord = match[1]?.includes('[') ? undefined : parseChord(match[1] ?? '')
        if (chord) {
          chart.chords.push(chord)
          parts.push({ text: match[1]!, chord })
        } else {
          unsupported = true
          parts.push({ text: match[0] })
        }
        cursor = match.index + match[0].length
      }
      const suffix = row.slice(cursor)
      if (suffix) parts.push({ text: suffix })
      if (unsupported || suffix.includes('[') || suffix.includes(']')) warn('symbol')
    } else {
      const tokens = trimmed.split(/\s+|\|+/).filter(Boolean)
      const chords = tokens.map(parseChord)
      if (chords.length && chords.every(chord => chord !== undefined)) {
        for (const [i, chord] of chords.entries()) {
          parts.push({ text: tokens[i]!, chord })
          chart.chords.push(chord)
        }
      } else {
        if (chords.some(Boolean)) warn('ambiguous')
        parts.push({ text: row })
      }
    }
    chart.lines.push({ parts })
    if (chart.chords.length > maxChords) return { error: 'tooLarge' }
  }
  return chart.chords.length ? { chart } : { error: 'noChords' }
}
