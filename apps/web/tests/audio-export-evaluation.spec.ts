import { expect, test } from '@playwright/test'

type CaptureResult = { mime: string; bytes: number; duration: number; peak: number }
type ProbeWindow = Window & { captureMix?: { start(): void; chunks(): number; stop(): Promise<CaptureResult> } }

test('evaluates recording the Studio master as a decodable WebM/Opus file', async ({ page }) => {
  await page.addInitScript(() => {
    const probe = window as ProbeWindow
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const destination = args[0]
      if (!probe.captureMix && destination instanceof AudioDestinationNode && destination.context instanceof AudioContext) {
        const context = destination.context
        const tap = context.createMediaStreamDestination()
        Reflect.apply(connect, this, [tap])
        const chunks: Blob[] = []
        let recorder: MediaRecorder
        probe.captureMix = {
          start() {
            recorder = new MediaRecorder(tap.stream, { mimeType: 'audio/webm;codecs=opus' })
            recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
            recorder.start(100)
          },
          chunks: () => chunks.length,
          stop: () => new Promise((resolve, reject) => {
            recorder.onerror = () => reject(new Error('MediaRecorder failed'))
            recorder.onstop = () => {
              const blob = new Blob(chunks, { type: recorder.mimeType })
              for (const track of tap.stream.getTracks()) track.stop()
              void blob.arrayBuffer().then(bytes => context.decodeAudioData(bytes)).then(decoded => {
                const peak = decoded.getChannelData(0).reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)
                resolve({ mime: blob.type, bytes: blob.size, duration: decoded.duration, peak })
              }, reject)
            }
            recorder.stop()
          }),
        }
      }
      return Reflect.apply(connect, this, args)
    } as typeof connect
  })

  await page.goto('/studio')
  await page.getByRole('button', { name: 'Enable sound' }).click()
  await expect(page.getByText('Sound on', { exact: true })).toBeVisible()
  await page.evaluate(() => (window as ProbeWindow).captureMix!.start())
  await page.getByRole('button', { name: 'Start backing' }).click()
  await expect(page.getByText('Backing is playing.')).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as ProbeWindow).captureMix!.chunks())).toBeGreaterThan(3)
  const result = await page.evaluate(() => (window as ProbeWindow).captureMix!.stop())
  expect(result.mime).toContain('opus')
  expect(result.bytes).toBeGreaterThan(0)
  expect(result.duration).toBeGreaterThan(0.3)
  expect(result.peak).toBeGreaterThan(0.001)
  await page.getByRole('button', { name: 'Stop sound' }).click()
})

test('evaluates local offline PCM rendering and WAV encoding without unlocking playback', async ({ page }) => {
  await page.goto('/studio/display')
  const result = await page.evaluate(async () => {
    const sampleRate = 24000
    const context = new OfflineAudioContext(1, sampleRate, sampleRate)
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.frequency.value = 440
    envelope.gain.value = 0
    envelope.gain.setValueAtTime(0, 0.1)
    envelope.gain.linearRampToValueAtTime(0.3, 0.11)
    envelope.gain.setValueAtTime(0.3, 0.6)
    envelope.gain.linearRampToValueAtTime(0, 0.7)
    oscillator.connect(envelope).connect(context.destination)
    oscillator.start(0.1)
    oscillator.stop(0.7)
    const samples = (await context.startRendering()).getChannelData(0)
    const dataBytes = samples.length * 2
    const wav = new ArrayBuffer(44 + dataBytes)
    const header = new DataView(wav)
    function tag(offset: number, value: string) {
      for (let i = 0; i < value.length; i++) header.setUint8(offset + i, value.charCodeAt(i))
    }
    tag(0, 'RIFF')
    header.setUint32(4, 36 + dataBytes, true)
    tag(8, 'WAVE')
    tag(12, 'fmt ')
    header.setUint32(16, 16, true)
    header.setUint16(20, 1, true)
    header.setUint16(22, 1, true)
    header.setUint32(24, sampleRate, true)
    header.setUint32(28, sampleRate * 2, true)
    header.setUint16(32, 2, true)
    header.setUint16(34, 16, true)
    tag(36, 'data')
    header.setUint32(40, dataBytes, true)
    samples.forEach((sample, index) => header.setInt16(44 + index * 2, sample * 32767, true))
    const pcm = (await context.decodeAudioData(wav)).getChannelData(0)
    const peak = pcm.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)
    return { frames: pcm.length, peak, initial: pcm[0], final: pcm.at(-1) }
  })
  expect(result.frames).toBe(24000)
  expect(result.peak).toBeCloseTo(0.3, 2)
  expect(result.initial).toBe(0)
  expect(result.final).toBe(0)
})
