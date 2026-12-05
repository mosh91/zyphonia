import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

function wave() {
  const samples = 8000 * 5
  const file = Buffer.alloc(44 + samples * 2)
  file.write('RIFF', 0)
  file.writeUInt32LE(file.length - 8, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(8000, 24)
  file.writeUInt32LE(16000, 28)
  file.writeUInt16LE(2, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36)
  file.writeUInt32LE(samples * 2, 40)
  return file
}

test('rejects invalid audio and keeps validated recordings playable until removed', async ({ page }) => {
  await page.goto('/learn/songs')
  await page.getByRole('link', { name: 'Local audio' }).click()
  const input = page.getByLabel('Choose an audio file')
  await input.setInputFiles({ name: 'broken.wav', mimeType: 'audio/wav', buffer: Buffer.from('RIFFabcdWAVE') })
  await expect(page.getByRole('alert')).toContainText('could not be played')
  const original = wave()
  await input.setInputFiles({ name: 'Warm-up.wav', mimeType: 'audio/wav', buffer: original })
  await expect(page.getByText('Recording saved on this device.')).toBeVisible()
  await page.reload()
  const player = page.locator('audio')
  await expect(player).toHaveJSProperty('duration', 5)
  await page.getByLabel('Playback speed').selectOption('0.75')
  await expect(player).toHaveJSProperty('playbackRate', 0.75)
  await player.evaluate(element => { (element as HTMLAudioElement).currentTime = 2 })
  await player.evaluate(element => (element as HTMLAudioElement).play())
  await expect.poll(() => player.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(2)
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect(player).toHaveJSProperty('paused', true)
  const pendingDownload = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download original' }).click()
  const download = await pendingDownload
  expect(download.suggestedFilename()).toBe('Warm-up.wav')
  const chunks: Buffer[] = []
  for await (const chunk of await download.createReadStream()) chunks.push(chunk)
  expect(Buffer.concat(chunks)).toEqual(original)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Remove recording', exact: true }).click()
  await page.getByRole('button', { name: 'Remove from library' }).click()
  await expect(page.getByText('Recording removed.')).toBeVisible()
  await page.reload()
  await expect(page.locator('audio')).toHaveCount(0)
})
