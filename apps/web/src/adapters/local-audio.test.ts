import { expect, it } from 'vitest'
import { localAudioType } from './local-audio'

it('accepts RIFF wave, ID3, and raw MPEG Layer III headers', () => {
  const encoder = new TextEncoder()
  expect(localAudioType(encoder.encode('RIFFabcdWAVE'))).toBe('audio/wav')
  expect(localAudioType(encoder.encode('ID3abcdefghi'))).toBe('audio/mpeg')
  expect(localAudioType(Uint8Array.of(0xff, 0xfb, 0x90, 0, 0, 0, 0, 0, 0, 0, 0, 0))).toBe('audio/mpeg')
})

it('rejects mislabeled containers, MPEG reserved fields, and truncated headers', () => {
  const encoder = new TextEncoder()
  expect(localAudioType(encoder.encode('RIFFabcdAVI '))).toBeUndefined()
  expect(localAudioType(Uint8Array.of(0xff, 0xfb, 0xfc, 0, 0, 0, 0, 0, 0, 0, 0, 0))).toBeUndefined()
  expect(localAudioType(encoder.encode('RIFFabcdWAV'))).toBeUndefined()
})
