export type MediaCue = { chord: number; seconds: number }
export const maxCueSeconds = 24 * 60 * 60

export function validMediaCues(cues: readonly MediaCue[], chordCount: number, end = maxCueSeconds) {
  return cues.every((cue, index) => {
    const previous = cues[index - 1]
    return Number.isInteger(cue.chord) && cue.chord >= 0 && cue.chord < chordCount &&
      Number.isFinite(cue.seconds) && cue.seconds >= 0 && cue.seconds < end &&
      (!previous || (previous.chord < cue.chord && previous.seconds < cue.seconds))
  })
}

export function currentMediaCue(cues: readonly MediaCue[], seconds: number) {
  for (let index = cues.length - 1; index >= 0; index--) {
    const cue = cues[index]!
    if (cue.seconds <= seconds) return cue
  }
}

const videoId = /^[A-Za-z0-9_-]{11}$/

export function youtubeId(input: string) {
  const text = input.trim()
  if (videoId.test(text)) return text
  try {
    const url = new URL(text)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return
    let id: string | undefined
    if (url.hostname === 'youtu.be') id = /^\/([\w-]+)\/?$/.exec(url.pathname)?.[1]
    if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') ?? undefined
      else id = /^\/(?:embed|shorts)\/([\w-]+)\/?$/.exec(url.pathname)?.[1]
    }
    if (id && videoId.test(id)) return id
  } catch { /* Invalid links are reported by the editor. */ }
}
