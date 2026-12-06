import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { observeOutputSignal } from './audio-signal'

async function savePreset(page: Page, title: string) {
  await page.getByRole('link', { name: 'Presets and setlists', exact: true }).click()
  await page.getByLabel('Preset name').fill(title)
  await page.getByRole('button', { name: 'Save current mix' }).click()
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
}

async function newSetlist(page: Page, title: string) {
  await page.getByRole('button', { name: 'New setlist' }).click()
  await expect(page.getByLabel('Setlist name')).toBeFocused()
  await page.getByLabel('Setlist name').fill(title)
}

async function addCue(page: Page, index: number, title: string, preset?: string) {
  await page.getByRole('button', { name: 'Add cue' }).click()
  await page.getByLabel(`Cue ${index} name`, { exact: true }).fill(title)
  if (preset) await page.getByRole('combobox', { name: `Cue ${index} preset`, exact: true }).selectOption({ label: preset })
}

test('orders cues, protects referenced presets, and applies each cue without changing the Studio mix', async ({ page }) => {
  const signal = await observeOutputSignal(page)
  await page.goto('/studio')
  await savePreset(page, 'Open keys')
  await page.getByRole('link', { name: 'Back to Studio' }).click()
  await page.getByLabel('Instrument sound').selectOption('square')
  await page.getByRole('slider', { name: 'Master level' }).press('Home')
  await savePreset(page, 'Quiet keys')
  await newSetlist(page, 'Evening set')
  await addCue(page, 1, 'Reflection', 'Quiet keys')
  await addCue(page, 2, 'Opening', 'Open keys')
  await page.getByRole('button', { name: 'Move cue 2 up' }).click()
  await expect(page.getByLabel('Cue 1 name')).toHaveValue('Opening')
  await page.getByRole('button', { name: 'Save setlist' }).click()
  await expect(page.getByRole('heading', { name: 'Evening set' })).toBeVisible()

  const preset = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Open keys' }) })
  await preset.getByRole('button', { name: 'Remove', exact: true }).click()
  await preset.getByRole('button', { name: 'Remove', exact: true }).last().click()
  await expect(page.getByRole('alert')).toHaveText('This preset is used in a setlist. Change or remove those cues first.')
  await preset.getByRole('button', { name: 'Cancel' }).click()

  await page.reload()
  await page.getByRole('link', { name: 'Open preflight' }).click()
  await expect(page.getByRole('heading', { name: 'Preflight' })).toBeVisible()
  await expect(page.getByText('Offline downloads require a supported production build.')).toBeVisible()
  await page.getByRole('button', { name: 'Enable sound' }).click()
  await expect(page.getByText('Browser audio is enabled. Play a key below to check what you hear.')).toBeVisible()
  await page.getByRole('button', { name: 'Start performance' }).click()
  await expect(page.getByRole('heading', { name: 'Opening' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Edit setlist' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Previous cue' })).toBeDisabled()
  await page.getByRole('button', { name: 'Start backing' }).click()
  await expect(page.getByText('Backing is playing.')).toBeVisible()
  await expect.poll(signal).toBeGreaterThan(0.001)

  await page.getByRole('button', { name: 'Next cue' }).click()
  await expect(page.getByRole('heading', { name: 'Reflection' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start backing' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Next cue' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Next cue' })).toBeFocused()
  await expect.poll(signal).toBeLessThan(0.0001)
  await page.getByRole('button', { name: 'Latch keys' }).click()
  await page.locator('[data-note="60"]').press('Enter')
  await expect(page.locator('[data-note="60"]')).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(signal).toBeLessThan(0.0001)

  await page.getByRole('button', { name: 'Previous cue' }).click()
  await expect(page.getByText('No active notes')).toBeVisible()
  await page.getByRole('button', { name: 'Start backing' }).click()
  await expect.poll(signal).toBeGreaterThan(0.001)
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect.poll(signal).toBeLessThan(0.0001)
  await page.getByRole('link', { name: 'Exit performance' }).click()
  await page.getByRole('link', { name: 'Back to Studio' }).click()
  await expect(page.getByLabel('Instrument sound')).toHaveValue('square')
  await expect(page.getByRole('slider', { name: 'Master level' })).toHaveValue('0')
  await page.getByRole('link', { name: 'Presets and setlists', exact: true }).click()
  await preset.getByRole('button', { name: 'Edit preset' }).click()
  await page.getByLabel('Preset name').fill('Recital keys')
  await page.getByRole('button', { name: 'Save preset' }).click()
  const renamed = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Recital keys' }) })
  await renamed.getByRole('button', { name: 'Load in Studio' }).click()
  await expect(page.getByLabel('Instrument sound')).toHaveValue('triangle')
  await expect(page.getByRole('slider', { name: 'Master level' })).toHaveValue('100')
})

test('checks the current offline build and reloads a performance offline', async ({ page, context }) => {
  const origin = 'http://127.0.0.1:4174'
  await page.goto(origin + '/studio')
  await savePreset(page, 'Travel keys')
  await newSetlist(page, 'Travel set')
  await addCue(page, 1, 'First song')
  await page.getByRole('button', { name: 'Save setlist' }).click()
  await page.getByRole('link', { name: 'Open preflight' }).click()
  const performanceUrl = page.url()
  await expect(page.getByText('This build has no complete offline copy.')).toBeVisible()
  await page.getByRole('link', { name: 'Open offline downloads' }).click()
  await page.getByRole('button', { name: 'Download for offline practice' }).click()
  await expect(page.getByText(/Available offline ·/)).toBeVisible({ timeout: 20000 })
  await page.goto(performanceUrl)
  await expect(page.getByText('This build is available offline.')).toBeVisible()

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('This build is available offline.')).toBeVisible()
  const opened = context.waitForEvent('page')
  await page.getByRole('button', { name: 'Open external display' }).click()
  const display = await opened
  await expect(display.getByRole('heading', { name: 'First song' })).toBeVisible()
  await page.bringToFront()
  await page.getByRole('button', { name: 'Start performance' }).click()
  await expect(page.getByRole('heading', { name: 'First song' })).toBeVisible()
  await expect(display.getByText('Preflight', { exact: true })).toHaveCount(0)
  await display.close()
})

test('restores a performance library into a fresh profile and opens it in Spanish on mobile', async ({ page, browser }) => {
  await page.goto('/studio')
  await savePreset(page, 'Ensayo')
  await newSetlist(page, 'Noche')
  await addCue(page, 1, 'Inicio')
  await page.getByRole('button', { name: 'Save setlist' }).click()
  await expect(page.getByRole('heading', { name: 'Noche' })).toBeVisible()
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const file = await (await download).path()
  const fresh = await browser.newContext({ locale: 'es-MX', viewport: { width: 390, height: 844 }, colorScheme: 'dark', reducedMotion: 'reduce' })
  try {
    const phone = await fresh.newPage()
    await phone.goto(new URL('/settings', page.url()).href)
    await phone.locator('input[type="file"]').setInputFiles(file!)
    await expect(phone.getByText('1 preajuste y 1 repertorio')).toBeVisible()
    await phone.getByRole('button', { name: 'Restaurar copia' }).click()
    await expect(phone.getByText('Se restauró la copia.')).toBeVisible()
    await phone.getByRole('link', { name: 'Estudio', exact: true }).click()
    await phone.getByRole('link', { name: 'Preajustes y repertorios' }).click()
    await expect(phone.getByRole('heading', { name: 'Ensayo' })).toBeVisible()
    await phone.getByRole('link', { name: 'Abrir prueba previa' }).click()
    await phone.getByRole('button', { name: 'Iniciar interpretación' }).click()
    await expect(phone.getByRole('heading', { name: 'Inicio' })).toBeVisible()
    await expect(phone.getByRole('button', { name: 'Detener sonido' })).toBeInViewport()
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    expect((await new AxeBuilder({ page: phone }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  } finally {
    await fresh.close()
  }
})

test('mirrors cues read-only, recovers after the display reloads, and clears it on exit', async ({ page, context }) => {
  await page.clock.install()
  await context.addInitScript(() => {
    if (location.pathname !== '/studio/display') return
    const init = AudioContext
    window.AudioContext = class extends init {
      constructor(options?: AudioContextOptions) {
        super(options)
        document.documentElement.dataset.displayAudio = 'opened'
      }
    }
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...args) {
      document.documentElement.dataset.displayStorage = 'opened'
      return Reflect.apply(open, this, args) as IDBOpenDBRequest
    }
  })
  await page.goto('/settings')
  await page.getByLabel('Theme').selectOption('dark')
  await page.getByRole('link', { name: 'Studio', exact: true }).click()
  await savePreset(page, 'Main keys')
  await newSetlist(page, 'Evening recital')
  await addCue(page, 1, 'Opening prelude')
  await addCue(page, 2, 'Closing waltz')
  await page.getByRole('button', { name: 'Save setlist' }).click()
  await page.getByRole('link', { name: 'Open preflight' }).click()

  const openDisplay = page.getByRole('button', { name: 'Open external display' })
  await page.evaluate(() => {
    const open = window.open
    window.open = () => {
      window.open = open
      return null
    }
  })
  await openDisplay.click()
  await expect(page.getByText(/The display window was blocked/)).toBeVisible()
  const opened = context.waitForEvent('page')
  await openDisplay.click()
  const display = await opened
  await expect(display.getByRole('heading', { name: 'Opening prelude' })).toBeVisible()
  await expect(display.getByText('Closing waltz', { exact: true })).toBeVisible()
  await expect(display.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(display.getByRole('button')).toHaveCount(0)
  await expect(display.locator('html[data-display-audio], html[data-display-storage]')).toHaveCount(0)
  expect(await display.evaluate(() => window.opener === null)).toBe(true)
  await expect(page.getByText(/Display connected/)).toBeVisible()

  await page.bringToFront()
  await page.getByRole('button', { name: 'Start performance' }).click()
  await page.getByRole('button', { name: 'Next cue' }).click()
  await expect(display.getByRole('heading', { name: 'Closing waltz' })).toBeVisible()
  await expect(display.getByText('Final cue')).toBeVisible()
  const displayUrl = display.url()
  await display.goto('/studio/display')
  await expect(display.getByText(/Open the external display from a setlist/)).toBeVisible()
  await page.clock.fastForward(8500)
  await expect(page.getByText(/The display did not respond/)).toBeVisible()
  await display.goto(displayUrl)
  await expect(page.getByText(/Display connected/)).toBeVisible()
  await display.reload()
  await expect(display.getByRole('heading', { name: 'Closing waltz' })).toBeVisible()
  await display.setViewportSize({ width: 390, height: 844 })
  expect(await display.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page: display }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])

  await display.close()
  await expect(page.getByText('Display closed.')).toBeVisible()
  const reopened = context.waitForEvent('page')
  await openDisplay.click()
  const secondDisplay = await reopened
  await expect(secondDisplay.getByRole('heading', { name: 'Closing waltz' })).toBeVisible()
  await page.bringToFront()
  await page.getByRole('link', { name: 'Exit performance' }).click()
  await expect(secondDisplay.getByText('Performance ended. You can close this window.')).toBeVisible()
  await expect(secondDisplay.getByRole('heading', { name: 'Closing waltz' })).toHaveCount(0)
})

test('clears stale cue text when the display no longer receives updates and recovers on a fresh snapshot', async ({ page }) => {
  await page.clock.install()
  await page.goto('/studio/display#3b8c9281-e51f-41a6-8b09-7e9608913763')
  await expect(page.getByText('Waiting for the performance window…')).toBeVisible()
  async function publish(title: string) {
    await page.evaluate(current => {
      const channel = new BroadcastChannel('zyphonia-performance-v1:' + location.hash.slice(1))
      channel.postMessage({ version: 1, type: 'cue', cue: { setlist: 'Test recital', current, upcoming: null,
        position: 1, total: 1, performing: true, language: 'en', theme: 'system' } })
      channel.close()
    }, title)
  }
  await publish('First cue')
  await expect(page.getByRole('heading', { name: 'First cue' })).toBeVisible()
  await page.clock.fastForward(8500)
  await expect(page.getByText(/Connection lost/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'First cue' })).toHaveCount(0)
  await publish('Resumed cue')
  await expect(page.getByRole('heading', { name: 'Resumed cue' })).toBeVisible()
})
