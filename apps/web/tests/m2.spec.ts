import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function followCues(page: Page, calibrating = false) {
  // Use DOM key events against the actual focused piano. React's cue changes on audio beats.
  await page.locator('.timed-cue').evaluate((cue, calibration) => {
    const keys = ['a', 's', 'd', 'f', 'g']
    const observer = new MutationObserver(() => {
      const match = (calibration ? /^Tap · (\d+)/ : /^Beat (\d+)/).exec(cue.textContent ?? '')
      if (!match) return
      const key = calibration ? 'a' : keys[Number(match[1]) - 1]!
      const play = () => {
        const piano = document.activeElement
        for (const type of ['keydown', 'keyup']) piano?.dispatchEvent(new KeyboardEvent(type, {
          key, code: 'Key' + key.toUpperCase(), bubbles: true,
        }))
      }
      // A simulated input path with a known positive delay exercises calibration persistence.
      if (calibration) window.setTimeout(play, 65)
      else play()
      if (Number(match[1]) === (calibration ? 8 : 5)) observer.disconnect()
    })
    observer.observe(cue, { subtree: true, characterData: true, childList: true })
  }, calibrating)
}

test('plays five notes to the beat, saves the tempo-specific result and cancels another take', async ({ page }) => {
  await page.goto('/learn')
  await page.getByRole('link', { name: 'Play on the beat' }).click()
  await page.getByLabel(/tempo/i).selectOption('120')
  await followCues(page)
  await page.getByRole('button', { name: 'Start timed practice' }).click()
  await expect(page.getByText('100% on pitch and on time', { exact: true })).toBeVisible({ timeout: 10000 })
  await expect(page.getByRole('button', { name: 'Start timed practice' })).toBeEnabled()
  await page.reload()
  await page.getByLabel(/tempo/i).selectOption('120')
  await expect(page.getByText('Last take at 120 BPM · 100% on pitch and on time')).toBeVisible()
  await page.getByRole('button', { name: 'Start timed practice' }).click()
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect(page.getByRole('button', { name: 'Start timed practice' })).toBeEnabled()
  await expect(page.getByText(/Count in ·/)).toHaveCount(0)
})

test('calibrates with visual beats in hardware mode and keeps the offset across reload', async ({ page }) => {
  await page.goto('/settings')
  await page.getByRole('region', { name: 'Sound output' }).getByRole('combobox').selectOption('hardware')
  await page.getByRole('link', { name: 'Learn', exact: true }).click()
  await page.getByRole('link', { name: 'Play on the beat' }).click()
  await page.getByText('Timing calibration (0 ms)').click()
  await followCues(page, true)
  await page.getByRole('button', { name: 'Calibrate timing' }).click()
  await expect(page.getByText(/Calibration complete/)).toBeVisible({ timeout: 14000 })
  const offset = await page.locator('summary').innerText()
  expect(offset).toMatch(/\([1-9]\d* ms\)/)
  await page.reload()
  await expect(page.getByText(offset, { exact: true })).toBeVisible()
  await page.getByText(offset, { exact: true }).click()
  await page.getByRole('button', { name: 'Reset offset' }).click()
  await expect(page.getByText('Timing calibration (0 ms)')).toBeVisible()
})

test('presents the beat sequence in Spanish on a narrow screen with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/settings')
  await page.getByLabel('Language', { exact: true }).selectOption('es')
  await page.getByRole('link', { name: 'Aprender', exact: true }).click()
  await page.getByRole('link', { name: 'Toca al pulso' }).click()
  await expect(page.getByText('Una nota por pulso · Do4 · Re4 · Mi4 · Fa4 · Sol4')).toBeVisible()
  await expect(page.locator('canvas')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
})

test('keeps the active count-in, stop control and touch targets together on mobile', async ({ page }) => {
  await page.goto('/learn/timed')
  await page.getByRole('heading', { name: 'Play on the beat' }).waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Start timed practice' }).click()
  await expect(page.getByText(/Count in ·/)).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Stop practice' })).toBeInViewport()
  for (const pitch of [60, 62, 64, 65, 67]) {
    const key = page.locator(`[data-note="${pitch}"] .key-face`)
    await expect(key).toBeInViewport({ ratio: 0.95 })
  }
  await page.getByRole('button', { name: 'Stop practice' }).click()
  await expect(page.getByRole('button', { name: 'Start timed practice' })).toBeEnabled()
})
