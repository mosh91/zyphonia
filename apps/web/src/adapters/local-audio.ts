export const maxLocalAudioBytes = 50 * 1024 * 1024

export function localAudioType(header: Uint8Array) {
  if (header.length < 12) return
  const signature = String.fromCharCode(...header.subarray(0, 12))
  if (signature.startsWith('RIFF') && signature.slice(8) === 'WAVE') return 'audio/wav'
  const second = header[1]!
  const third = header[2]!
  const layerThree = (second & 0xe6) === 0xe2 && (second & 0x18) !== 0x08
  const validRate = (third & 0xf0) !== 0xf0 && (third & 0x0c) !== 0x0c
  if (signature.startsWith('ID3') || (header[0] === 0xff && layerThree && validRate)) return 'audio/mpeg'
}

export function audioDuration(blob: Blob, signal: AbortSignal): Promise<number> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const url = URL.createObjectURL(blob)
    const audio = new Audio()
    const timer = window.setTimeout(stop, 10_000)
    function cleanup() {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', stop)
      audio.onloadedmetadata = null
      audio.onerror = null
      audio.removeAttribute('src')
      audio.load()
      URL.revokeObjectURL(url)
    }
    function stop() {
      cleanup()
      reject(new Error('Audio metadata unavailable'))
    }
    audio.preload = 'metadata'
    audio.onerror = stop
    audio.onloadedmetadata = () => {
      const duration = audio.duration
      if (!Number.isFinite(duration) || duration <= 0) {
        stop()
        return
      }
      cleanup()
      resolve(duration)
    }
    signal.addEventListener('abort', stop, { once: true })
    audio.src = url
  })
}
