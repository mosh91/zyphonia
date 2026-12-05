import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const planner = '/learn/planner'
const keyboard = 'Find your way around the keyboard'
const planSection = (page: Page) => page.getByRole('region', { name: 'Today’s session' })
const reviewSection = (page: Page) => page.getByRole('region', { name: 'Spaced reviews' })

async function finishKeyboard(page: Page) {
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.locator('[data-note="60"]').focus()
  for (const key of ['a', 's', 'd', 'f', 'g']) await page.keyboard.press(key)
  await expect(page.getByText('Exercise complete', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
}

test('plans four blocks, keeps preferences and schedules a completed review across days', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T18:00:00Z'))
  await page.goto('/learn')
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await expect(reviewSection(page)).toContainText('schedule your first review')
  await page.getByLabel('Session length').selectOption('45')
  await page.getByLabel('Focus', { exact: true }).selectOption('reading')
  await expect(planSection(page).getByRole('listitem').filter({ hasText: 'Read the treble staff' })).toContainText('18 min')
  await planSection(page).getByRole('link', { name: keyboard }).click()
  await finishKeyboard(page)
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await expect(planSection(page)).toContainText('Practiced today')
  await expect(reviewSection(page).locator('time')).toHaveAttribute('datetime', '2026-12-06')
  await page.clock.setFixedTime(new Date('2026-12-06T18:00:00Z'))
  await page.reload()
  await expect(page.getByLabel('Session length')).toHaveValue('45')
  await expect(page.getByLabel('Focus', { exact: true })).toHaveValue('reading')
  await expect(reviewSection(page)).toContainText('Due today')
  await reviewSection(page).getByRole('link', { name: keyboard }).click()
  await finishKeyboard(page)
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await expect(reviewSection(page).locator('time')).toHaveAttribute('datetime', '2026-12-09')
  await page.getByRole('link', { name: 'Play freely in Studio' }).click()
  await expect(page).toHaveURL(/\/studio$/)
})

test('restores review history and opens a private chart and a timed take with their saved settings', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T18:00:00Z'))
  const createdAt = '2026-12-01T18:00:00.000Z'
  await page.goto('/settings')
  const backup = {
    version: 1, format: 'zyphonia-backup', createdAt,
    settings: { language: 'en', theme: 'light', names: 'american', audio: 'software', range: { low: 48, high: 72 },
      plan: { minutes: 15, focus: 'repertoire' } },
    songs: [{ id: 'my-chart', title: 'Rehearsal', source: '{key: C}\nC | F', createdAt }],
    attempts: ['song:my-chart:2', 'timed-keyboard-120', 'song:unavailable:0'].map(exerciseId => ({
      id: 'take-' + exerciseId, exerciseId, version: 1, errors: 0, accuracy: 100, createdAt,
    })),
  }
  await page.getByLabel('Choose a backup file').setInputFiles({
    name: 'practice.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Restore backup' }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
  await page.getByRole('link', { name: 'Learn', exact: true }).click()
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await expect(page.getByLabel('Focus', { exact: true })).toHaveValue('repertoire')
  await expect(reviewSection(page).getByRole('listitem')).toHaveCount(2)
  await reviewSection(page).getByRole('link', { name: 'Rehearsal · +2 semitones' }).click()
  await expect(page.getByRole('heading', { name: 'Rehearsal' })).toBeVisible()
  await expect(page.getByLabel('Transpose (semitones)')).toHaveValue('2')
  await expect(page.getByText('Key D', { exact: true })).toBeVisible()
  await page.goBack()
  await reviewSection(page).getByRole('link', { name: 'Play on the beat · 120 BPM' }).click()
  await expect(page.getByLabel(/tempo/i)).toHaveValue('120')
})

test('provides a keyboard-accessible Spanish planner on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/settings')
  await page.getByLabel('Language', { exact: true }).selectOption('es')
  await page.goto(planner)
  await expect(page.getByRole('heading', { name: 'Plan de práctica' })).toBeVisible()
  await page.getByLabel('Duración de la sesión').focus()
  await page.keyboard.press('End')
  await expect(page.getByLabel('Duración de la sesión')).toHaveValue('60')
  await expect(page.getByRole('region', { name: 'Repasos espaciados' })).toContainText('mañana')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
})
