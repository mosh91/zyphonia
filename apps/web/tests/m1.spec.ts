import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { observeOutputSignal } from './audio-signal'

const accessibility = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
const exampleChart = '{title: Test rehearsal}\n{key: C}\n[C]First [G]second, <b>plain text</b>.'
const songURL = '/learn/songs'

async function importSong(page: Page, source = exampleChart) {
  await page.goto(songURL)
  await page.getByLabel('Chart text').fill(source)
  await page.getByRole('button', { name: 'Preview chart' }).click()
  await page.getByRole('button', { name: 'Save and practice' }).click()
  await expect(page.getByRole('heading', { name: 'Test rehearsal' })).toBeVisible()
}

async function playChord(page: Page, pitches: number[]) {
  for (const pitch of pitches) await page.locator(`[data-note="${pitch}"]`).press('Enter')
  for (const pitch of pitches) await page.locator(`[data-note="${pitch}"]`).press('Enter')
}

test('imports and saves lyrics as text, transposes chords, and completes the song with the virtual keyboard', async ({ page }) => {
  await importSong(page)
  await expect(page.getByText('<b>plain text</b>.', { exact: false })).toBeVisible()
  await page.getByLabel('Transpose (semitones)').selectOption('2')
  await expect(page.getByText('Key D', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.getByRole('button', { name: 'Latch keys' }).click()
  await playChord(page, [50, 54, 57])
  await playChord(page, [57, 61, 64])
  await expect(page.getByText('Exercise complete', { exact: true })).toBeVisible()
  await expect(page.getByText(/100% pitch accuracy/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
  await page.reload()
  await page.getByRole('button', { name: 'Test rehearsal' }).click()
  await expect(page.getByText('Key C', { exact: true })).toBeVisible()
  await page.getByLabel('Transpose (semitones)').selectOption('2')
  await expect(page.getByText('Last result: 100% pitch accuracy')).toBeVisible()
})

test('loops a chord and starts and stops the metronome on the audio output', async ({ page }) => {
  const signal = await observeOutputSignal(page)
  await importSong(page)
  await page.getByText('Metronome and loop', { exact: true }).click()
  await page.getByLabel('First chord').fill('2')
  await page.getByLabel('Last chord').fill('1')
  await page.getByRole('button', { name: 'Set loop' }).click()
  await expect(page.getByRole('alert')).toContainText('Choose chord numbers')
  await page.getByLabel('Last chord').fill('2')
  await page.getByRole('button', { name: 'Set loop' }).click()
  await expect(page.getByText('Repeating chords 2 through 2 in patient mode.')).toBeVisible()
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.getByRole('button', { name: 'Latch keys' }).click()
  await playChord(page, [55, 59, 62])
  await expect(page.getByText('Correct. Now hold G3 + B3 + D4 together.')).toBeVisible()
  await expect.poll(signal).toBeLessThan(0.0001)
  await page.getByRole('button', { name: 'Start metronome' }).click()
  await expect(page.getByText('Metronome running at 80 BPM.')).toBeVisible()
  await expect.poll(signal, { intervals: [20, 30], timeout: 3000 }).toBeGreaterThan(0.001)
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect(page.getByRole('button', { name: 'Start metronome' })).toBeVisible()
  await expect.poll(signal).toBeLessThan(0.0001)
})

test('finds lessons, renders a treble staff, and highlights a chord inversion on a small screen', async ({ page }) => {
  await page.goto('/learn/diagnostic')
  await page.getByRole('radio', { name: 'C4', exact: true }).first().check()
  await page.getByRole('radio', { name: 'C4 + E4 + G4', exact: true }).check()
  await page.getByRole('radio', { name: 'E4', exact: true }).last().check()
  await page.getByRole('button', { name: 'Get lesson suggestion' }).click()
  await page.getByRole('link', { name: 'Read the treble staff' }).click()
  await expect(page.getByTestId('lesson-notation').locator('svg')).toBeVisible()
  await expect(page.getByText('E4 · G4 · B4 · D5', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.getByRole('link', { name: 'Chord explorer', exact: true }).click()
  await page.getByLabel('Inversion', { exact: true }).selectOption('1')
  await expect(page.getByText('E3 + G3 + C4', { exact: true })).toBeVisible()
  await expect(page.locator('[data-note="52"]')).toHaveAttribute('data-target', 'true')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page }).withTags(accessibility).analyze()).violations).toEqual([])
})

test('exports a backup, previews it in a fresh browser and merges records on confirmation', async ({ page, browser }) => {
  await importSong(page)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Theme').selectOption('dark')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const path = await (await download).path()
  const context = await browser.newContext()
  try {
    const fresh = await context.newPage()
    await fresh.goto('/settings')
    await fresh.getByLabel('Choose a backup file').setInputFiles(path)
    await expect(fresh.getByText('This backup contains 1 song and 0 attempts.')).toBeVisible()
    await expect(fresh.getByLabel('Theme')).toHaveValue('system')
    await fresh.getByRole('button', { name: 'Restore backup' }).click()
    await expect(fresh.getByText('Backup restored.')).toBeVisible()
    await expect(fresh.getByLabel('Theme')).toHaveValue('dark')
    await fresh.getByLabel('Choose a backup file').setInputFiles(path)
    await fresh.getByRole('button', { name: 'Restore backup' }).click()
    await expect(fresh.getByText('Backup restored.')).toBeVisible()
    await fresh.goto(songURL)
    await expect(fresh.getByRole('button', { name: 'Test rehearsal' })).toHaveCount(1)
    expect((await new AxeBuilder({ page: fresh }).withTags(accessibility).analyze()).violations).toEqual([])
  } finally {
    await context.close()
  }
})

test('opens the three sourced starter charts in Spanish', async ({ page }) => {
  await page.goto('/settings')
  await page.getByLabel('Language', { exact: true }).selectOption('es')
  await page.goto(songURL)
  for (const [title, key] of [
    ['Sublime Gracia', 'Sol'], ['Santo, Santo, Santo', 'Re'], ['Castillo Fuerte es Nuestro Dios', 'Re'],
  ] as const) {
    await page.getByRole('button', { name: title, exact: true }).click()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page.getByText(`Tonalidad ${key}`, { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edición de referencia' })).toHaveAttribute('href', /^https:\/\/openhymnal\.org\//)
    await expect(page.getByText(/aviso[s]? de importación/)).toHaveCount(0)
    await page.getByRole('button', { name: 'Volver a canciones' }).click()
  }
})

test('keeps version-one settings and attempts through the songs-store migration', async ({ page }) => {
  await page.route('**/migration-fixture', route => route.fulfill({ contentType: 'text/html', body: '<title>Migration fixture</title>' }))
  await page.goto('/migration-fixture')
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('zyphonia', 10)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => {
      const db = request.result
      db.createObjectStore('settings', { keyPath: 'key' }).put({
        key: 'preferences', value: { theme: 'dark', language: 'en' },
      })
      const attempts = db.createObjectStore('attempts', { keyPath: 'id' })
      attempts.createIndex('[exerciseId+version+createdAt]', ['exerciseId', 'version', 'createdAt'])
      attempts.put({
        id: 'previous', exerciseId: 'c-major-triad', version: 1,
        createdAt: '2026-12-04T00:00:00.000Z', errors: 1, accuracy: 80,
      })
    }
    request.onsuccess = () => { request.result.close(); resolve() }
  }))
  await page.goto('/learn')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByText('Last result: 80% pitch accuracy')).toBeVisible()
  await importSong(page)
})
