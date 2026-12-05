import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('opens all three classical excerpts and moves the active staff note with practice', async ({ page }) => {
  await page.goto('/learn/songs')
  const list = page.getByRole('region', { name: 'Classical excerpts' })
  await expect(list.getByRole('link')).toHaveCount(3)
  for (const [label, measures] of [
    ['Prelude in C major, BWV 846', 2], ['Piano Sonata No. 16 in C major, K. 545', 4], ['Für Elise', 3],
  ] as const) {
    await list.getByRole('link', { name: label, exact: true }).click()
    await expect(page.getByRole('heading', { name: label, exact: true })).toBeVisible()
    await expect(page.locator('.classical-score svg')).toHaveCount(measures)
    await expect(page.getByRole('link', { name: 'Source edition' })).toHaveAttribute('href', /^https:/)
    if (label !== 'Für Elise') await page.getByRole('link', { name: 'Back to songs' }).click()
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await expect(page.locator('.classical-score li:visible')).toHaveCount(1)
  await expect(page.locator('[data-reading-step="0"]')).toHaveAttribute('data-score-active', '')
  const notes = [76, 75, 76, 75, 76, 71, 74, 72, 69, 60, 64, 69]
  for (const [index, pitch] of notes.entries()) {
    await page.locator(`[data-note="${pitch}"]`).press('Enter')
    if (index < notes.length - 1) {
      await expect(page.locator(`[data-reading-step="${index + 1}"]`)).toHaveAttribute('data-score-active', '')
    }
  }
  await expect(page.getByText('Exercise complete', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await page.getByRole('region', { name: 'Spaced reviews' }).getByRole('link', { name: 'Für Elise' }).click()
  await expect(page.getByText('Last result: 100% pitch accuracy')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
})
