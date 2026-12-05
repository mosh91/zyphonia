import { describe, expect, it } from 'vitest'
import { calibrationOffset, finishTimed, playTimed, recordTap, startTimed } from './timed'

describe('quarter-note timing', () => {
  const notes = [60, 62, 64, 65, 67]
  it('counts each beat once, with distinct early, late, wrong, extra and missing notes', () => {
    let take = startTimed(notes.length)
    for (const [pitch, ms] of [[60, -110], [60, 30], [62, 365], [64, 1111], [67, 1500]] as const) {
      take = playTimed(notes, take, pitch, ms, 500)
    }
    const score = finishTimed(take)
    expect(score.beats.map(beat => beat.grade)).toEqual(['onTime', 'early', 'late', 'wrongPitch', 'missed'])
    expect(score).toMatchObject({ extras: 1, errors: 5, accuracy: 17 })
  })
  it('respects half-beat boundaries and accepts input corrected for a measured delay', () => {
    const empty = startTimed(5)
    expect(playTimed(notes, empty, 60, -251, 500)).toBe(empty)
    expect(playTimed(notes, empty, 67, 2250, 500)).toBe(empty)
    let take = empty
    notes.forEach((pitch, i) => { take = playTimed(notes, take, pitch, i * 500 + 165 - 165, 500) })
    expect(finishTimed(take)).toMatchObject({ accuracy: 100, errors: 0 })
    expect(finishTimed(empty).beats.every(beat => beat.grade === 'missed')).toBe(true)
  })
  it('estimates signed calibration from distinct near-beat taps and rejects insufficient input', () => {
    const samples = new Map<number, number>()
    for (const time of [-750, 280, 6000, -80, 30, 750 - 60, 1500 - 50]) recordTap(samples, time)
    expect(samples.size).toBe(3)
    expect(calibrationOffset(samples)).toBeUndefined()
    recordTap(samples, 2250 + 240)
    expect(calibrationOffset(samples)).toBe(-55)
  })
})
