import { masteryThreshold } from './mastery'

export const practiceAreas = ['technique', 'theory', 'reading', 'repertoire'] as const
export type PracticeArea = typeof practiceAreas[number]
export type PlanFocus = PracticeArea | 'balanced'
export const sessionLengths = [15, 30, 45, 60] as const
export type SessionLength = typeof sessionLengths[number]
const intervals = [1, 3, 7, 14] as const
const dayMs = 86400000

// Calendar-day ordinals make a practice day independent of its length across DST changes.
export function localDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / dayMs
}
export function calendarDate(day: number) {
  return new Date(day * dayMs)
}

type Recall = { id: string; exerciseId: string; createdAt: string; accuracy: number; version: number }
export type Review = { exerciseId: string; due: number; lastDay: number; stage: number }

export function scheduleReviews(history: readonly Recall[], today: number, versions: ReadonlyMap<string, number>) {
  const reviews = new Map<string, Review>()
  const ordered = [...history].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id))
  for (const attempt of ordered) {
    if (versions.get(attempt.exerciseId) !== attempt.version) continue
    const day = localDay(new Date(attempt.createdAt))
    if (!Number.isFinite(day) || day > today) continue
    const previous = reviews.get(attempt.exerciseId)
    let stage = attempt.accuracy >= masteryThreshold ? 0 : -1
    let due = day + intervals[0]
    if (previous && attempt.accuracy >= masteryThreshold) {
      stage = previous.stage
      due = previous.due
      if (day >= due) {
        stage = Math.min(stage + 1, intervals.length - 1)
        due = day + intervals[stage]!
      }
    }
    reviews.set(attempt.exerciseId, { exerciseId: attempt.exerciseId, lastDay: day, stage, due })
  }
  return [...reviews.values()].sort((a, b) => a.due - b.due || a.exerciseId.localeCompare(b.exerciseId))
}

// Allocate whole minutes. Distribute leftover minutes by largest fractional share.
export function planMinutes(total: SessionLength, focus: PlanFocus) {
  const weights = practiceAreas.map(area => area === focus ? 2 : 1)
  const sum = weights.reduce<number>((a, b) => a + b, 0)
  const shares = weights.map(weight => total * weight / sum)
  const minutes = shares.map(Math.floor)
  const remainder = total - minutes.reduce((a, b) => a + b, 0)
  const byFraction = shares.map((share, index) => ({ index, fraction: share - minutes[index]! }))
    .sort((a, b) => b.fraction - a.fraction)
  for (const { index } of byFraction.slice(0, remainder)) minutes[index] = minutes[index]! + 1
  return practiceAreas.map((area, index) => ({ area, minutes: minutes[index]! }))
}
