import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function virtualKey(page: Page, pitch: number) {
  await page.locator(`[data-note="${pitch}"]`).click({ position: { x: 10, y: 150 } })
}

test('completes the patient exercise with multiple input methods and restores the result', async ({ page }) => {
  await page.goto('/learn')
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Play C4.' })).toBeVisible()
  await virtualKey(page, 62)
  await expect(page.getByText('Try again. The target is C4.')).toBeVisible()
  await virtualKey(page, 60)
  await virtualKey(page, 64)
  await virtualKey(page, 67)
  await page.getByRole('button', { name: 'Latch keys' }).click()
  for (const pitch of [60, 64, 67]) await virtualKey(page, pitch)
  await expect(page.getByText('Exercise complete', { exact: true })).toBeVisible()
  await expect(page.getByText(/80% pitch accuracy/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
  await page.reload()
  await expect(page.getByText('Last result: 80% pitch accuracy')).toBeVisible()

  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.locator('[data-note="60"]').focus()
  for (const key of ['a', 'd', 'g']) await page.keyboard.press(key)
  for (const key of ['a', 'd', 'g']) await page.keyboard.down(key)
  await expect(page.getByText('Mastery reached', { exact: false })).toBeVisible()
  for (const key of ['g', 'd', 'a']) await page.keyboard.up(key)
})

test('persists locale, theme and a validated custom range', async ({ page }) => {
  await page.goto('/settings')
  await page.getByLabel('Theme').selectOption('dark')
  await page.getByLabel('Key range').selectOption('custom')
  await page.getByLabel('Lowest MIDI note').fill('62')
  await page.getByLabel('Highest MIDI note').fill('59')
  await page.getByRole('button', { name: 'Apply range' }).click()
  await expect(page.getByRole('alert')).toContainText('lowest note first')
  await page.getByLabel('Highest MIDI note').fill('65')
  await page.getByRole('button', { name: 'Apply range' }).click()
  await page.getByLabel('Language', { exact: true }).selectOption('es')
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await page.getByRole('link', { name: 'Estudio' }).click()
  await expect(page.locator('[data-note]')).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Re4', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('[data-note]')).toHaveCount(4)
  await page.getByRole('link', { name: 'Aprender' }).click()
  await expect(page.getByText('Se muestra un rango que incluye las notas del ejercicio.')).toBeVisible()
})

test('opens a simulated MIDI input, tracks velocity and sustain, and recovers after removal', async ({ page }) => {
  await page.addInitScript(() => {
    const input = {
      id: 'ct-s1', name: 'CASIO USB-MIDI', state: 'connected',
      onmidimessage: null as ((event: { data: Uint8Array; timeStamp: number }) => void) | null,
      open: async () => {}, close: async () => {},
    }
    const access = { inputs: new Map([[input.id, input]]), onstatechange: null as (() => void) | null }
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => access })
    window.addEventListener('zyphonia-test-midi', event => {
      const data = (event as CustomEvent<number[] | string>).detail
      if (typeof data === 'string') {
        input.state = data
        access.onstatechange?.()
      } else input.onmidimessage?.({ data: Uint8Array.from(data), timeStamp: performance.now() })
    })
  })
  const midi = (data: number[] | string) => page.evaluate(detail => {
    window.dispatchEvent(new CustomEvent('zyphonia-test-midi', { detail }))
  }, data)
  await page.goto('/studio')
  await page.getByRole('button', { name: 'Connect MIDI' }).click()
  await expect(page.getByText('CASIO USB-MIDI · MIDI connected')).toBeVisible()
  const c4 = page.getByRole('button', { name: 'C4', exact: true })
  await midi([0x90, 60, 104])
  await expect(c4).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Velocity 104')).toBeVisible()
  await midi([0xb0, 64, 127])
  await midi([0x90, 60, 0])
  await expect(c4).toHaveAttribute('data-active', 'sustained')
  await midi('disconnected')
  await expect(page.getByText(/MIDI device disconnected/)).toBeVisible()
  await expect(page.getByText('No active notes')).toBeVisible()
  await midi('connected')
  await expect(page.getByText('CASIO USB-MIDI · MIDI connected')).toBeVisible()
  await midi([0x90, 60, 41])
  await expect(page.getByText('Velocity 41')).toBeVisible()
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect(page.getByText('No active notes')).toBeVisible()
})

test('checks accessibility and roving focus at desktop and mobile sizes', async ({ page }) => {
  await page.goto('/learn')
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.locator('[data-note="60"]').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-note="61"]')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('[data-note="60"]')).toBeFocused()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.getByRole('link', { name: 'Studio' }).click()
  await expect(page.getByRole('heading', { name: 'Play freely' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
})

test('renders browser synth audio after a gesture and silences it on stop', async ({ page }) => {
  await page.addInitScript(() => {
    let tap: AnalyserNode | undefined
    const connect = AudioNode.prototype.connect
    // Observe the same signal that reaches the destination without playing a second copy.
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const destination = args[0]
      if (!tap && destination instanceof AudioDestinationNode && destination.context instanceof AudioContext) {
        tap = destination.context.createAnalyser()
        Reflect.apply(connect, this, [tap])
      }
      return Reflect.apply(connect, this, args)
    } as typeof connect
    window.addEventListener('zyphonia-test-signal', () => {
      const values = new Float32Array(tap?.fftSize ?? 0)
      tap?.getFloatTimeDomainData(values)
      document.documentElement.dataset.testAudio = String(values.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0))
    })
  })
  async function signal() {
    return page.evaluate(() => {
      window.dispatchEvent(new Event('zyphonia-test-signal'))
      return Number(document.documentElement.dataset.testAudio)
    })
  }
  await page.goto('/studio')
  await page.getByRole('button', { name: 'Enable sound' }).click()
  await expect(page.getByText('Sound on', { exact: true })).toBeVisible()
  await page.locator('[data-note="60"]').focus()
  for (const key of ['a', 'd', 'g']) await page.keyboard.down(key)
  await expect.poll(signal).toBeGreaterThan(0.001)
  await page.getByRole('button', { name: 'Stop sound' }).click()
  await expect.poll(signal).toBeLessThan(0.0001)
  for (const key of ['a', 'd', 'g']) await page.keyboard.up(key)
})
