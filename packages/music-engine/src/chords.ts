import type { NoteNames } from './keyboard'

export const chordIntervals = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9],
  '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], add9: [0, 4, 7, 14], '9': [0, 4, 7, 10, 14],
} as const
export type ChordQuality = keyof typeof chordIntervals
export type Chord = { root: number; quality: ChordQuality; bass?: number; flat?: boolean }

const roots = new Map([
  ['c', 0], ['d', 2], ['e', 4], ['f', 5], ['g', 7], ['a', 9], ['b', 11],
  ['do', 0], ['re', 2], ['mi', 4], ['fa', 5], ['sol', 7], ['la', 9], ['si', 11],
])
const rootPattern = /^(do|re|mi|fa|sol|la|si|[a-g])([#b♯♭]?)/i
const aliases = new Map<string, ChordQuality>([
  ['major', ''], ['maj', ''], ['M', ''], ['minor', 'm'], ['min', 'm'], ['-', 'm'],
  ['+', 'aug'], ['°', 'dim'], ['o', 'dim'], ['sus', 'sus4'], ['M7', 'maj7'],
  ['min7', 'm7'], ['ø', 'm7b5'], ['ø7', 'm7b5'], ['°7', 'dim7'],
])

function pitchClass(value: number) {
  return ((value % 12) + 12) % 12
}

function parseRoot(value: string) {
  const match = rootPattern.exec(value)
  const root = roots.get(match?.[1]?.toLowerCase() ?? '')
  if (!match || root === undefined) return undefined
  const accidental = match[2]
  const flat = accidental?.toLowerCase() === 'b' || accidental === '♭'
  return { pitch: pitchClass(root + (flat ? -1 : accidental ? 1 : 0)), flat, rest: value.slice(match[0].length) }
}

export function parseChord(symbol: string): Chord | undefined {
  const [name, slash, ...extra] = symbol.trim().split('/')
  if (!name || extra.length || slash === '') return undefined
  const root = parseRoot(name)
  if (!root) return undefined
  const quality = aliases.get(root.rest) ?? root.rest.toLowerCase()
  if (!Object.hasOwn(chordIntervals, quality)) return undefined
  const bass = slash === undefined ? undefined : parseRoot(slash)
  if (slash !== undefined && (!bass || bass.rest)) return undefined
  return { root: root.pitch, quality: quality as ChordQuality, bass: bass?.pitch, flat: root.flat || bass?.flat }
}

const sharpNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const flatNames = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
const solfege: Record<string, string> = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' }

export function pitchClassName(pitch: number, names: NoteNames, flat = false) {
  const label = (flat ? flatNames : sharpNames)[pitchClass(pitch)]!
  return names === 'latin' ? solfege[label[0]!] + label.slice(1) : label
}

export function chordName(chord: Chord, names: NoteNames) {
  const root = pitchClassName(chord.root, names, chord.flat)
  const bass = chord.bass === undefined ? '' : '/' + pitchClassName(chord.bass, names, chord.flat)
  return root + chord.quality + bass
}

export function transposeChord(chord: Chord, semitones: number): Chord {
  return {
    ...chord,
    root: pitchClass(chord.root + semitones),
    bass: chord.bass === undefined ? undefined : pitchClass(chord.bass + semitones),
  }
}

export function chordVoicing(chord: Chord, inversion = 0): number[] {
  const root = 48 + chord.root
  const notes = chordIntervals[chord.quality].map(interval => root + interval)
  if (chord.bass !== undefined && chord.bass !== chord.root) {
    const bass = root - pitchClass(chord.root - chord.bass)
    return [bass, ...notes.filter(note => pitchClass(note) !== chord.bass)]
  }
  if (!Number.isInteger(inversion) || inversion < 1 || inversion >= notes.length) return notes
  const upper = notes.slice(inversion)
  let highest = upper.at(-1)!
  for (const note of notes.slice(0, inversion)) {
    highest = note + 12 * (Math.floor((highest - note) / 12) + 1)
    upper.push(highest)
  }
  return upper
}
