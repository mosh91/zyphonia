import { expect, it } from 'vitest'
import { backingBeat, channelGain, defaultStudioMix, firstBackingStep, keyboardParts } from './studio-mix'

it('routes layered notes to both sounds and assigns the split point to the primary sound', () => {
  expect(keyboardParts(undefined, 48)).toEqual(['primary'])
  expect(keyboardParts(defaultStudioMix, 48)).toEqual(['primary'])
  expect(keyboardParts({ ...defaultStudioMix, mode: 'layer' }, 48)).toEqual(['primary', 'secondary'])
  const split = { mode: 'split', splitNote: 60 } as const
  expect(keyboardParts(split, 59)).toEqual(['secondary'])
  expect(keyboardParts(split, 60)).toEqual(['primary'])
})

it('keeps channel level independent of mute', () => {
  expect(channelGain({ level: 42, muted: false })).toBe(0.42)
  expect(channelGain({ level: 42, muted: true })).toBe(0)
})

it('loops the four-bar progression in both meters and transposes bass and chord notes', () => {
  const straight = defaultStudioMix.backing
  const waltz = { ...straight, pattern: 'waltz', key: 2 } as const
  expect(backingBeat(straight, 0)).toEqual({ bass: 48, notes: [] })
  expect(backingBeat(straight, 2)).toEqual({ bass: 55, notes: [60, 64, 67] })
  expect(backingBeat(straight, 4)).toEqual({ bass: 45, notes: [] })
  expect(backingBeat(straight, 16)).toEqual(backingBeat(straight, 0))
  expect(backingBeat(waltz, 2)).toEqual({ bass: undefined, notes: [62, 66, 69] })
  expect(backingBeat(waltz, 4).notes).toEqual([59, 62, 66])
  expect(backingBeat(waltz, 12)).toEqual(backingBeat(waltz, 0))
})

it('keeps the scheduled beat index and skips late beats without resetting phase', () => {
  expect(firstBackingStep(0, 9.99, 10, 0.5)).toBe(0)
  expect(firstBackingStep(1, 10.02, 10, 0.5)).toBe(1)
  expect(firstBackingStep(1, 11.51, 10, 0.5)).toBe(4)
  expect(firstBackingStep(5, 11.51, 10, 0.5)).toBe(5)
})
