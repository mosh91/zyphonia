import { describe, expect, it } from 'vitest'
import { chordName, chordVoicing, parseChord, transposeChord } from './chords'
import { maxSongInput, parseSongChart } from './song-chart'

describe('chord voicings', () => {
  it('transposes both chord root and bass with negative wraparound', () => {
    const original = parseChord('Do/Mi')!
    expect(chordName(transposeChord(original, -1), 'american')).toBe('B/D♯')
    expect(chordName(original, 'latin')).toBe('Do/Mi')
    expect(chordVoicing(original)).toEqual([40, 48, 55])
  })

  it('preserves chord tones across inversions and handles chord extensions', () => {
    expect(chordVoicing(parseChord('C')!, 1)).toEqual([52, 55, 60])
    expect(chordVoicing(parseChord('Cadd9')!, 1)).toEqual([52, 55, 62, 72])
    expect(chordName(parseChord('Si♭M7')!, 'latin')).toBe('Si♭maj7')
    expect(parseChord('C/E/G')).toBeUndefined()
    expect(parseChord('C/')).toBeUndefined()
  })
})

describe('chart import', () => {
  it('keeps lyrics literal and accepts ChordPro and plain chord rows', () => {
    const source = '{t: Practice}\r\n{key: C}\r\n{soc}\r\n[C]Hello <script>[G/B]there\r\n{eoc}\r\nAm | F'
    const result = parseSongChart(source)
    if (!('chart' in result)) throw new Error(result.error)
    expect(result.chart.title).toBe('Practice')
    expect(result.chart.lines[1]?.parts[1]?.text).toBe('Hello <script>')
    expect(result.chart.chords.map(chord => chordName(chord, 'american'))).toEqual(['C', 'G/B', 'Am', 'F'])
    expect(result.chart.warnings).toEqual([])
  })

  it('reports unusable symbols, directives and ambiguous lines and bounds input', () => {
    const result = parseSongChart('{include: unsafe}\n[Cbmaj7]first [Fmagic], [G\nC lyric')
    expect('chart' in result && result.chart.warnings).toEqual([
      { line: 1, kind: 'directive' }, { line: 2, kind: 'symbol' }, { line: 3, kind: 'ambiguous' },
    ])
    expect(parseSongChart('lyrics only')).toEqual({ error: 'noChords' })
    expect(parseSongChart('C\0')).toEqual({ error: 'invalid' })
    expect(parseSongChart('C'.repeat(maxSongInput + 1))).toEqual({ error: 'tooLarge' })
    expect(parseSongChart('C '.repeat(129))).toEqual({ error: 'tooLarge' })
  })
})
