import { expect, test } from '@playwright/test'

const melody = Buffer.from('4d546864000000060000000100604d54726b0000000c00903c6460903e6400ff2f00', 'hex')

test('rejects a damaged file, saves MIDI for patient practice and schedules a review', async ({ page }) => {
  await page.goto('/learn/songs')
  const input = page.getByLabel('Choose a MIDI file')
  await input.setInputFiles({ name: 'bad.mid', mimeType: 'audio/midi', buffer: melody.subarray(0, -1) })
  await expect(page.getByRole('alert')).toContainText('MIDI file is malformed')
  await input.setInputFiles({ name: 'Simple melody.mid', mimeType: 'audio/midi', buffer: melody })
  await page.getByRole('button', { name: 'Save MIDI and practice' }).click()
  await expect(page.getByRole('heading', { name: 'Simple melody' })).toBeVisible()
  await expect(page.getByLabel('MIDI track')).toContainText('Track 1 · 2 steps')
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.locator('[data-note="60"]').focus()
  await page.keyboard.press('a')
  await page.keyboard.press('s')
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await page.reload()
  await page.getByRole('region', { name: 'Spaced reviews' }).getByRole('link', { name: 'Simple melody · Track 1, section 1' }).click()
  await expect(page.getByText('Last result: 100% pitch accuracy')).toBeVisible()
})
