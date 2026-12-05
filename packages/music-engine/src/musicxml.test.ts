import { expect, it } from 'vitest'
import { readMusicXml, type XmlElement } from './musicxml'

function node(localName: string, content: XmlElement[] | string = [], attrs: Record<string, string> = {}): XmlElement {
  return { localName, children: typeof content === 'string' ? [] : content,
    textContent: typeof content === 'string' ? content : null, getAttribute: key => attrs[key] ?? null }
}

function pitch(step: string, octave = '4', alter = '0', extra: XmlElement[] = []) {
  return node('note', [...extra, node('pitch', [node('step', step), node('octave', octave), node('alter', alter)]), node('duration', '1')])
}

const score = (...events: XmlElement[]) => node('score-partwise', [
  node('movement-title', 'Short score'),
  node('part-list', [node('score-part', [node('part-name', 'Piano')], { id: 'P1' })]),
  node('part', [node('measure', events)], { id: 'P1' }),
])

it('combines voices and chords by onset, skips a tie continuation and reads sounding pitch', () => {
  const result = readMusicXml(score(pitch('C'), pitch('E', '4', '0', [node('chord')]), pitch('D', '4', '-1'),
    node('backup', [node('duration', '2')]), pitch('C', '3'), pitch('C', '3', '0', [node('tie', [], { type: 'stop' })])))
  expect(result).toEqual({ title: 'Short score', tracks: [{ name: 'Piano', steps: [[48, 60, 64], [61]], tooWide: false }] })
})

it('rejects invalid timing, fractional pitches and unsupported layouts', () => {
  expect(readMusicXml(score(node('backup', [node('duration', '2')])))).toEqual({ error: 'invalid' })
  expect(readMusicXml(score(pitch('C', '4', '0.5')))).toEqual({ error: 'unsupported' })
  expect(readMusicXml(score(node('attributes', [node('transpose')]), pitch('C')))).toEqual({ error: 'unsupported' })
  expect(readMusicXml(node('score-timewise'))).toEqual({ error: 'unsupported' })
})
