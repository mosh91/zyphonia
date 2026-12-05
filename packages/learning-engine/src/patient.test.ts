import { expect, it } from 'vitest'
import { firstExercise, masteryThreshold, patientAccuracy, playPatient, practiceSection, startPatient } from './index'

it('waits for exact pitches and a physically held triad in any arrival order', () => {
  const play = (state: ReturnType<typeof startPatient>, note: number, held = [note]) =>
    playPatient(firstExercise.steps, state, note, new Set(held))
  let state = play(startPatient(), 72)
  expect(state).toEqual({ step: 0, errors: 1, feedback: 'wrong' })
  for (const note of [60, 64, 67]) state = play(state, note)
  expect(state.step).toBe(3)
  expect(play(state, 67, [60, 67]).step).toBe(3)
  expect(play(state, 67, [60, 64, 67, 73]).step).toBe(3)
  state = play(state, 60, [67, 64, 60])
  expect(state.feedback).toBe('complete')
  expect(play(state, 75)).toBe(state)
  expect(patientAccuracy(state.step, state.errors)).toBe(80)
  expect(patientAccuracy(4, 0)).toBeGreaterThanOrEqual(masteryThreshold)
})

it('translates inclusive loop numbers into a bounded slice', () => {
  expect(practiceSection(4, 2, 4)).toEqual({ start: 1, end: 4 })
  for (const [first, last] of [[0, 1], [2, 1], [1, 5], [1.5, 3]] as const) {
    expect(practiceSection(4, first, last)).toBeUndefined()
  }
})
