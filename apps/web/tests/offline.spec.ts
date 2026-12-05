import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.use({ baseURL: 'http://127.0.0.1:4174' })
const catalog = '/learn/songs/catalog'

test('downloads verified assets, reopens catalog and score offline, and removes the pack', async ({ page, context }) => {
  await page.goto('/learn/songs')
  await page.getByRole('link', { name: 'Repertoire catalog' }).click()
  await expect(page.getByRole('link', { name: /^Source edition for / })).toHaveCount(6)
  await page.getByRole('button', { name: 'Download for offline practice' }).click()
  await expect(page.getByText(/Available offline ·/)).toBeVisible({ timeout: 20000 })

  const offline = await context.newPage()
  await context.setOffline(true)
  await offline.goto('http://127.0.0.1:4174' + catalog)
  await expect(offline.getByText(/Available offline ·/)).toBeVisible()
  await offline.getByRole('link', { name: 'Für Elise', exact: true }).click()
  await expect(offline.locator('.classical-score svg')).toHaveCount(3)
  await offline.getByRole('button', { name: 'Start exercise' }).click()
  await expect(offline.locator('[data-reading-step="0"]')).toHaveAttribute('data-score-active', '')
  await offline.goto('http://127.0.0.1:4174' + catalog)
  await offline.getByRole('link', { name: 'Amazing Grace', exact: true }).click()
  await expect(offline.getByRole('heading', { name: 'Amazing Grace', exact: true })).toBeVisible()
  await offline.goBack()
  await offline.setViewportSize({ width: 390, height: 844 })
  await offline.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  expect(await offline.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page: offline }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await offline.getByRole('button', { name: 'Remove download' }).click()
  await expect(offline.getByText('Offline download removed.')).toBeVisible()
  expect(await offline.evaluate(async () => (await caches.keys()).filter(name => name.startsWith('zyphonia-offline-')))).toEqual([])
})

test('detects a missing offline asset and retains the old pack if refresh fails', async ({ page }) => {
  await page.goto(catalog)
  await page.getByRole('button', { name: 'Download for offline practice' }).click()
  await expect(page.getByText(/Available offline ·/)).toBeVisible({ timeout: 20000 })
  const name = await page.evaluate(async () => (await caches.keys()).find(key => key.startsWith('zyphonia-offline-build-'))!)
  await page.route('**/offline-manifest.json', async route => {
    const response = await route.fetch()
    const body = await response.json()
    body.files.push({ path: '/assets/missing.js', bytes: 1, sha256: '0'.repeat(64) })
    await route.fulfill({ response, json: body })
  })
  await page.getByRole('button', { name: 'Refresh download' }).click()
  await expect(page.getByRole('alert')).toContainText('download could not be completed')
  await expect(page.getByText(/Available offline ·/)).toBeVisible()
  expect(await page.evaluate(async () => (await caches.keys()).filter(key => key.startsWith('zyphonia-offline-build-')))).toEqual([name])
  await page.evaluate(async key => (await caches.open(key)).delete('/index.html'), name)
  await page.reload()
  await expect(page.getByText(/Some offline files are missing/)).toBeVisible()
})
