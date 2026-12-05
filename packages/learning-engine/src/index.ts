export { masteryThreshold } from './mastery'
export * from './planner'

export const firstExercise = {
  id: 'c-major-triad',
  version: 1,
  steps: [[60], [64], [67], [60, 64, 67]],
} as const

export type PatientState = { step: number; errors: number; feedback: 'waiting' | 'correct' | 'wrong' | 'complete' }

export function startPatient(): PatientState {
  return { step: 0, errors: 0, feedback: 'waiting' }
}

export function playPatient(
  steps: readonly (readonly number[])[],
  state: PatientState,
  note: number,
  held: ReadonlySet<number>,
): PatientState {
  const expected = steps[state.step]
  if (!expected) return state
  if (!expected.includes(note)) return { ...state, errors: state.errors + 1, feedback: 'wrong' }
  if (expected.length > 1 && (held.size !== expected.length || !expected.every(pitch => held.has(pitch)))) {
    return { ...state, feedback: 'waiting' }
  }
  const step = state.step + 1
  return { ...state, step, feedback: step === steps.length ? 'complete' : 'correct' }
}

export function patientAccuracy(completedSteps: number, errors: number): number {
  const opportunities = completedSteps + errors
  return opportunities ? Math.round(100 * completedSteps / opportunities) : 0
}

export type PatientExercise = {
  id: string
  version: number
  steps: readonly (readonly number[])[]
}

export function practiceSection(count: number, from: number, to: number) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > count || from > to) return undefined
  return { start: from - 1, end: to }
}

export const noteExercise = {
  id: 'keyboard-fundamentals', version: 1, steps: [[60], [62], [64], [65], [67]],
} as const satisfies PatientExercise

export const readingExercise = {
  id: 'treble-reading', version: 1, steps: [[64], [67], [71], [74]],
} as const satisfies PatientExercise

export * from './timed'
