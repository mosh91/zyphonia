export const maxAbcSize = 32768

const natural = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const
type Letter = keyof typeof natural
const majorKeys = 'Cb Gb Db Ab Eb Bb F C G D A E B F# C#'.split(' ')
const minorKeys = 'Ab Eb Bb F C G D A E B F# C# G# D# A#'.split(' ')
const sharps = 'FCGDAEB'
const flats = 'BEADGCF'
type AbcResult = { title?: string; steps: number[][] } | { error: 'tooLarge' | 'unsupported' | 'invalid' | 'noNotes' }

export function parseAbc(source: string): AbcResult {
  if (source.length > maxAbcSize) return { error: 'tooLarge' }
  let title: string | undefined
  let signature: string | undefined
  let shift = 0
  let indexSeen = false
  const music: string[] = []

  for (const raw of source.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
    const line = raw.trim()
    if (line.startsWith('%%')) {
      if (/^%%abc-(?:2\.[01])$/.test(line)) continue
      return { error: 'unsupported' }
    }
    const text = line.split('%', 1)[0]!.trim()
    if (!text) continue
    const field = /^([A-Za-z]):\s*(.*)$/.exec(text)
    if (!field) {
      if (signature === undefined) return { error: 'invalid' }
      music.push(text)
      continue
    }
    const [, key, value] = field
    if (key === 'X') {
      if (indexSeen || signature !== undefined) return { error: 'unsupported' }
      indexSeen = true
    } else if (key === 'T' && signature === undefined) title ??= value
    else if (key === 'K' && signature === undefined) {
      if (!value || value.toLowerCase() === 'none') {
        signature = ''
        continue
      }
      const tonic = /^([A-G][#b]?)\s*(major|minor|maj|min|m)?$/i.exec(value!)
      if (!tonic) return { error: 'unsupported' }
      const root = tonic[1]![0]!.toUpperCase() + tonic[1]!.slice(1).toLowerCase()
      const mode = tonic[2]?.toLowerCase()
      const keyIndex = (mode && mode !== 'major' && mode !== 'maj' ? minorKeys : majorKeys).indexOf(root)
      if (keyIndex < 0) return { error: 'unsupported' }
      shift = Math.sign(keyIndex - 7)
      signature = (shift < 0 ? flats : sharps).slice(0, Math.abs(keyIndex - 7))
    } else if (!'ABCDFGHLMNOQRSTWZw'.includes(key!)) {
      return { error: 'unsupported' }
    }
  }
  if (signature === undefined) return { error: 'invalid' }

  const note = /([_=^]{1,2})?([A-Ga-g])([,']*)/y
  const length = /(?:[1-9]\d*)?(?:\/[1-9]\d*|\/+)?/y
  const steps: number[][] = []
  const barAccidentals = new Map<Letter, number>()
  for (const line of music) {
    let offset = 0
    let chord: number[] | undefined
    function skipLength() {
      length.lastIndex = offset
      const match = length.exec(line)
      if (match) offset = length.lastIndex
    }
    while (offset < line.length) {
      const char = line[offset]!
      if (/\s/.test(char)) { offset++; continue }
      if (!chord && (char === '|' || line.startsWith('[|', offset))) {
        if (line.startsWith('|:', offset) || line.startsWith('|1', offset) || line.startsWith('|2', offset)) {
          return { error: 'unsupported' }
        }
        barAccidentals.clear()
        offset += line.startsWith('[|', offset) || line.startsWith('|]', offset) ? 2 : 1
        continue
      }
      if (char === '[' && !chord) { chord = []; offset++; continue }
      if (char === ']' && chord) {
        if (!chord.length || chord.length > 10) return { error: 'unsupported' }
        steps.push([...new Set(chord)].sort((a, b) => a - b))
        chord = undefined
        offset++
        skipLength()
        continue
      }
      if (!chord && (char === 'z' || char === 'x' || char === 'Z' || char === 'X')) {
        offset++
        skipLength()
        continue
      }
      if (!chord && char === '"') {
        const end = line.indexOf('"', offset + 1)
        if (end === -1) return { error: 'invalid' }
        offset = end + 1
        continue
      }

      note.lastIndex = offset
      const match = note.exec(line)
      if (!match) return { error: 'unsupported' }
      offset = note.lastIndex
      const [, accidental, spelling, octave] = match
      const letter = spelling!.toUpperCase() as Letter
      const base = 60 + natural[letter] + (letter === spelling ? 0 : 12) +
        [...octave!].reduce((sum, sign) => sum + (sign === "'" ? 12 : -12), 0)
      if (accidental) {
        if (!['=', '^', '^^', '_', '__'].includes(accidental)) return { error: 'unsupported' }
        barAccidentals.set(letter, accidental === '=' ? 0 : accidental[0] === '^' ? accidental.length : -accidental.length)
      }
      const pitch = base + (barAccidentals.get(letter) ?? (signature.includes(letter) ? shift : 0))
      if (pitch < 0 || pitch > 127) return { error: 'unsupported' }
      if (chord) chord.push(pitch)
      else steps.push([pitch])
      skipLength()
    }
    if (chord) return { error: 'invalid' }
  }
  if (steps.length > 4096) return { error: 'tooLarge' }
  return steps.length ? { title, steps } : { error: 'noNotes' }
}
