export type KeyboardRange = { low: number; high: number }
export type NoteNames = 'american' | 'latin'

export const keyboardRanges = [
  { low: 48, high: 72 }, { low: 48, high: 79 }, { low: 48, high: 84 },
  { low: 36, high: 84 }, { low: 36, high: 96 }, { low: 28, high: 100 },
  { low: 28, high: 103 }, { low: 21, high: 108 },
] satisfies KeyboardRange[]

const american = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const latin = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si']
const blackNotes = new Set([1, 3, 6, 8, 10])

export function noteName(note: number, names: NoteNames): string {
  return (names === 'latin' ? latin : american)[note % 12] + String(Math.floor(note / 12) - 1)
}

export function noteFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12)
}

export function isKeyboardRange(range: KeyboardRange): boolean {
  return Number.isInteger(range.low) && Number.isInteger(range.high) &&
    range.low >= 0 && range.high <= 127 && range.high >= range.low
}

export function keyboardLayout(range: KeyboardRange) {
  const keys: { note: number; x: number; width: number; black: boolean }[] = []
  let position = 0
  for (let note = range.low; note <= range.high; note++) {
    const black = blackNotes.has(note % 12)
    keys.push({ note, x: black ? position - 0.3 : position, width: black ? 0.6 : 1, black })
    if (!black) position++
  }
  const first = keys[0]
  const last = keys.at(-1)
  if (!first || !last) return { keys, width: 0 }
  return {
    keys: keys.map(key => ({ ...key, x: key.x - first.x })),
    width: last.x + last.width - first.x,
  }
}
