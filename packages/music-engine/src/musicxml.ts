export const maxMusicXmlSize = 512 * 1024

// The score reader consumes an XML tree without depending on a browser parser.
export interface XmlElement {
  readonly localName: string
  readonly children: ArrayLike<XmlElement>
  readonly textContent: string | null
  getAttribute(name: string): string | null
}

type Part = { name?: string; steps: number[][]; tooWide: boolean }
export type MusicXmlResult = { title?: string; tracks: Part[] } | { error: 'invalid' | 'unsupported' | 'tooLarge' | 'noNotes' }

const semitones = new Map([['C', 0], ['D', 2], ['E', 4], ['F', 5], ['G', 7], ['A', 9], ['B', 11]])
const children = (parent: XmlElement, name: string) => Array.from(parent.children).filter(child => child.localName === name)
const child = (parent: XmlElement, name: string) => children(parent, name)[0]
const value = (parent: XmlElement, name: string) => child(parent, name)?.textContent?.trim()

function integer(text: string | undefined) {
  if (!text || !/^[+-]?\d+(?:\.0+)?$/.test(text)) return undefined
  const result = Number(text)
  return Number.isSafeInteger(result) ? result : undefined
}

function readPart(part: XmlElement): { part: Part } | Extract<MusicXmlResult, { error: string }> {
  const steps: number[][] = []
  for (const measure of children(part, 'measure')) {
    let cursor = 0
    let advanced = false
    let previousOnset: number | undefined
    const attacks = new Map<number, Set<number>>()
    for (const event of Array.from(measure.children)) {
      if (event.localName === 'attributes') {
        if (child(event, 'transpose') || child(event, 'for-part') || (advanced && child(event, 'divisions'))) {
          return { error: 'unsupported' }
        }
        continue
      }
      const note = event.localName === 'note'
      const backup = event.localName === 'backup'
      if (!note && !backup && event.localName !== 'forward') continue
      if (note && child(event, 'grace')) continue

      advanced = true
      const duration = integer(value(event, 'duration'))
      if (duration === undefined || duration <= 0) return { error: 'invalid' }
      if (!note) {
        cursor += backup ? -duration : duration
        if (cursor < 0 || !Number.isSafeInteger(cursor)) return { error: 'invalid' }
        previousOnset = undefined
        continue
      }

      const chord = !!child(event, 'chord')
      const onset = chord ? previousOnset : cursor
      if (onset === undefined) return { error: 'invalid' }
      if (!chord) {
        cursor += duration
        if (!Number.isSafeInteger(cursor)) return { error: 'invalid' }
      }
      previousOnset = onset
      if (child(event, 'rest') || child(event, 'unpitched') || child(event, 'cue')) continue

      const pitch = child(event, 'pitch')
      if (!pitch) return { error: 'invalid' }
      const step = semitones.get(value(pitch, 'step') ?? '')
      const octave = integer(value(pitch, 'octave'))
      const alter = integer(value(pitch, 'alter') ?? '0')
      if (step === undefined || octave === undefined) return { error: 'invalid' }
      if (alter === undefined) return { error: 'unsupported' }
      const midi = 12 * (octave + 1) + step + alter
      if (midi < 0 || midi > 127) return { error: 'unsupported' }
      if (children(event, 'tie').some(tie => tie.getAttribute('type') === 'stop')) continue
      const notes = attacks.get(onset) ?? new Set<number>()
      notes.add(midi)
      attacks.set(onset, notes)
      if (steps.length + attacks.size > 4096) return { error: 'tooLarge' }
    }
    for (const [, notes] of [...attacks].sort(([a], [b]) => a - b)) steps.push([...notes].sort((a, b) => a - b))
  }
  return { part: { steps, tooWide: steps.some(notes => notes.length > 10) } }
}

export function readMusicXml(root: XmlElement): MusicXmlResult {
  if (root.localName === 'score-timewise') return { error: 'unsupported' }
  if (root.localName !== 'score-partwise') return { error: 'invalid' }
  const parts = children(root, 'part')
  if (parts.length > 64) return { error: 'tooLarge' }
  const partList = child(root, 'part-list')
  const names = new Map(partList ? children(partList, 'score-part').map(part => [
    part.getAttribute('id'), value(part, 'part-name'),
  ]) : [])
  const tracks: Part[] = []
  for (const element of parts) {
    const parsed = readPart(element)
    if ('error' in parsed) return parsed
    const name = names.get(element.getAttribute('id'))?.slice(0, 120)
    tracks.push({ ...parsed.part, name })
  }
  if (!tracks.some(track => track.steps.length && !track.tooWide)) return { error: 'noNotes' }
  const work = child(root, 'work')
  return { title: value(root, 'movement-title') || (work && value(work, 'work-title')), tracks }
}
