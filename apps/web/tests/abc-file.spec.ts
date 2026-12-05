import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('previews an ABC title, rejects repeats, practices the notes and reopens a saved review', async ({ page }) => {
  await page.goto('/learn/songs')
  const abc = page.getByLabel('Choose an ABC file')
  const upload = (body: string) => abc.setInputFiles({
    name: 'tune.abc', mimeType: 'text/vnd.abc', buffer: Buffer.from('X:1\nT:Two Notes\nK:C\n' + body),
  })
  await upload('|: C D :|')
  await expect(page.getByRole('alert')).toContainText('unsupported ABC notation')
  await expect(page.getByRole('button', { name: 'Save ABC and practice' })).toHaveCount(0)
  await upload('C D |]')
  await expect(page.getByLabel('Song title')).toHaveValue('Two Notes')
  await page.getByRole('button', { name: 'Save ABC and practice' }).click()
  await expect(page.getByRole('heading', { name: 'Two Notes' })).toBeVisible()
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.locator('[data-note="60"]').focus()
  await page.keyboard.press('a')
  await page.keyboard.press('s')
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await page.reload()
  await page.getByRole('region', { name: 'Spaced reviews' }).getByRole('link', { name: 'Two Notes · Section 1' }).click()
  await expect(page.getByText('Last result: 100% pitch accuracy')).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
})
