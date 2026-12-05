import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { wave } from './audio-fixture'

test('attaches a local recording, saves and reloads a chord marker, and seeks from it', async ({ page }) => {
  await page.goto('/learn/songs/audio')
  await page.getByLabel('Choose an audio file').setInputFiles({
    name: 'Reference.wav', mimeType: 'audio/wav', buffer: wave(),
  })
  await expect(page.getByText('Recording saved on this device.')).toBeVisible()
  await page.getByRole('link', { name: 'Back to songs' }).click()
  await page.getByRole('button', { name: 'Amazing Grace', exact: true }).click()
  await page.getByText('Sync a recording or video', { exact: true }).click()
  await page.getByLabel('Recording', { exact: true }).selectOption({ label: 'Reference' })
  await page.getByRole('button', { name: 'Attach media' }).click()
  await expect(page.locator('audio')).toHaveJSProperty('duration', 5)
  await page.getByLabel('Time in seconds').fill('1.25')
  await page.getByRole('button', { name: 'Save marker' }).click()
  await expect(page.getByText('Marker saved.')).toBeVisible()
  await page.getByLabel('Chord to mark').selectOption('1')
  await page.getByLabel('Time in seconds').fill('0.5')
  await page.getByRole('button', { name: 'Save marker' }).click()
  await expect(page.getByRole('alert')).toContainText('Times must increase')

  await page.reload()
  await page.getByRole('button', { name: 'Amazing Grace', exact: true }).click()
  await page.getByText('Sync a recording or video', { exact: true }).click()
  await page.getByRole('button', { name: '0:01.25 · Chord 1 · G' }).click()
  await expect(page.locator('audio')).toHaveJSProperty('currentTime', 1.25)
  await expect(page.getByText('Current marked chord · Chord 1 · G')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
})

test('loads an official YouTube embed only on request and uses the saved start time', async ({ page }) => {
  const requests: string[] = []
  await page.route('https://www.youtube-nocookie.com/**', route => {
    requests.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: '<title>Embed test</title>' })
  })
  await page.goto('/learn/songs')
  await page.getByRole('button', { name: 'Amazing Grace', exact: true }).click()
  await page.getByText('Sync a recording or video', { exact: true }).click()
  await page.getByLabel('Media source').selectOption('youtube')
  await page.getByLabel('YouTube link or video ID').fill('https://youtube.com.example.org/watch?v=M7lc1UVf-VE')
  await page.getByRole('button', { name: 'Attach media' }).click()
  await expect(page.getByRole('alert')).toContainText('valid HTTPS YouTube link')
  await page.getByLabel('YouTube link or video ID').fill('https://youtu.be/M7lc1UVf-VE')
  await page.getByRole('button', { name: 'Attach media' }).click()
  await page.getByLabel('Time in seconds').fill('48')
  await page.getByRole('button', { name: 'Save marker' }).click()
  await expect(page.getByText('Marker saved.')).toBeVisible()
  expect(requests).toEqual([])
  await page.getByRole('button', { name: '0:48 · Chord 1 · G' }).click()
  await expect.poll(() => requests).toEqual(['https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?start=48&hl=en'])
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect(page.locator('iframe')).toHaveCount(0)
})
