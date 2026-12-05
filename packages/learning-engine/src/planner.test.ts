import { describe, expect, it } from 'vitest'
import { calendarDate, localDay, planMinutes, practiceAreas, scheduleReviews, sessionLengths, type PlanFocus } from './planner'

const firstDay = localDay(new Date(2026, 11, 1))
const versions = new Map([['keyboard', 1]])
function attempt(offset: number, accuracy = 100, hour = 12) {
  const date = new Date(2026, 11, 1 + offset, hour)
  return { id: date.toISOString(), exerciseId: 'keyboard', version: 1, accuracy, createdAt: date.toISOString() }
}

describe('spaced recall', () => {
  it('advances only on a due recall at mastery, caps at fourteen days, and handles unordered history', () => {
    const history = [0, 1, 4, 11, 25].map(day => attempt(day, 85)).reverse()
    for (const [index, due] of [[0, 1], [1, 4], [4, 11], [11, 25], [25, 39]] as const) {
      expect(scheduleReviews(history, firstDay + index, versions)[0]?.due).toBe(firstDay + due)
    }
    expect(scheduleReviews([...history, attempt(12), attempt(12, 96, 13)], firstDay + 12, versions)[0]?.due).toBe(firstDay + 25)
  })
  it('restores the one-day interval on a weak attempt, including one before its due date', () => {
    const history = [attempt(0), attempt(1), attempt(2, 84), attempt(2, 100, 13), attempt(3), attempt(4)]
    expect(scheduleReviews(history, firstDay + 2, versions)[0]?.due).toBe(firstDay + 3)
    expect(scheduleReviews(history, firstDay + 3, versions)[0]?.due).toBe(firstDay + 4)
    expect(scheduleReviews(history, firstDay + 4, versions)[0]?.due).toBe(firstDay + 7)
  })
  it('ignores future attempts, unsupported exercises, invalid dates and older exercise versions', () => {
    const baseline = attempt(0)
    const history = [attempt(1), { ...baseline, exerciseId: 'missing' }, { ...baseline, version: 2 }, { ...baseline, createdAt: '' }]
    expect(scheduleReviews(history, firstDay, versions)).toEqual([])
  })
  it('counts local calendar days across month and year boundaries', () => {
    const day = localDay(new Date(2026, 11, 31, 23, 59))
    expect(localDay(new Date(2027, 0, 1, 0, 1)) - day).toBe(1)
    expect(calendarDate(day + 1).toISOString().slice(0, 10)).toBe('2027-01-01')
  })
})

it('allocates every session minute and gives the chosen area the most time', () => {
  for (const duration of sessionLengths) {
    for (const focus of ['balanced' as PlanFocus, ...practiceAreas]) {
      const parts = planMinutes(duration, focus)
      expect(parts.map(part => part.area)).toEqual(practiceAreas)
      expect(parts.reduce((sum, part) => sum + part.minutes, 0)).toBe(duration)
      expect(parts.every(part => Number.isInteger(part.minutes) && part.minutes > 0)).toBe(true)
      const minutes = parts.map(part => part.minutes)
      if (focus === 'balanced') expect(Math.max(...minutes) - Math.min(...minutes)).toBeLessThanOrEqual(1)
      else expect(parts.find(part => part.area === focus)?.minutes).toBeGreaterThan(Math.max(...parts.filter(part => part.area !== focus).map(part => part.minutes)))
    }
  }
})
