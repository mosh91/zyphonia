import { expect, it } from 'vitest'
import { maxMidiBytes, parseMidiFile, readMidiSource } from './midi-file'

const end = [0, 255, 47, 0]
function file(tracks: number[][], format = tracks.length > 1 ? 1 : 0) {
  return Uint8Array.from([77, 84, 104, 100, 0, 0, 0, 6, 0, format, 0, tracks.length, 0, 96,
    ...tracks.flatMap(track => [77, 84, 114, 107, 0, 0, 0, track.length, ...track])])
}

it('keeps original track order, groups simultaneous attacks and skips drums and zero velocity', () => {
  const input = file([end, [0, 0x90, 60, 110, 0, 64, 90, 0, 67, 0, 0, 0x99, 35, 90,
    0x81, 0x01, 0x90, 62, 100, ...end]])
  expect(parseMidiFile(input)).toEqual({ file: {
    ticksPerQuarter: 96, tracks: [{ steps: [], tooWide: false }, { steps: [[60, 64], [62]], tooWide: false }],
  } })
})

it('rejects oversized, malformed and unsupported data', () => {
  expect(parseMidiFile(new Uint8Array(maxMidiBytes + 1))).toEqual({ error: 'tooLarge' })
  expect(parseMidiFile(file([end], 2))).toEqual({ error: 'unsupported' })
  expect(parseMidiFile(file([[0x81, 0x81, 0x81, 0x81, ...end]]))).toEqual({ error: 'invalid' })
  expect(parseMidiFile(file([[0, 0xff, 1, 50, ...end]]))).toEqual({ error: 'invalid' })
  expect(parseMidiFile(file([end]).slice(0, -1))).toEqual({ error: 'invalid' })
  expect(parseMidiFile(file([[0, 0x99, 35, 100, ...end]]))).toEqual({ error: 'noNotes' })
  expect(readMidiSource('xxxx')).toEqual({ error: 'invalid' })
})
