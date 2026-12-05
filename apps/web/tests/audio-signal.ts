import type { Page } from '@playwright/test'

export async function observeOutputSignal(page: Page) {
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
  return async function signal() {
    return page.evaluate(() => {
      window.dispatchEvent(new Event('zyphonia-test-signal'))
      return Number(document.documentElement.dataset.testAudio)
    })
  }
}
