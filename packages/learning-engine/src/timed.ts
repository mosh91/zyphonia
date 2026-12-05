// One quarter note per beat. The count-in and exercise share the same audio-clock origin.
export const countInBeats = 4
export const calibrationBeats = 8
export const calibrationBpm = 80
const toleranceMs = 110
export const maxOffsetMs = 250

export type BeatGrade = 'onTime' | 'early' | 'late' | 'wrongPitch' | 'missed'
export type BeatResult = { grade: BeatGrade; deltaMs?: number }
export type TimedTake = { beats: (BeatResult | undefined)[]; extras: number }

export function startTimed(length: number): TimedTake {
  return { beats: Array.from({ length }), extras: 0 }
}

// elapsedMs is relative to the first target, after count-in and offset correction.
export function playTimed(pitches: readonly number[], take: TimedTake, pitch: number, elapsedMs: number, beatMs: number): TimedTake {
  const index = Math.floor(elapsedMs / beatMs + 0.5)
  const target = pitches[index]
  if (target === undefined) return take
  if (take.beats[index]) return { ...take, extras: take.extras + 1 }
  const deltaMs = Math.round(elapsedMs - index * beatMs)
  const grade = target !== pitch ? 'wrongPitch' : Math.abs(deltaMs) <= toleranceMs ? 'onTime' : deltaMs < 0 ? 'early' : 'late'
  const beats = take.beats.slice()
  beats[index] = { grade, deltaMs }
  return { ...take, beats }
}

export function finishTimed(take: TimedTake) {
  const beats = take.beats.map(beat => beat ?? { grade: 'missed' as const })
  const hits = beats.filter(beat => beat.grade === 'onTime').length
  const total = beats.length + take.extras
  return { beats, extras: take.extras, errors: total - hits, accuracy: total ? Math.round(100 * hits / total) : 0 }
}

export function recordTap(samples: Map<number, number>, elapsedMs: number) {
  const beatMs = 60000 / calibrationBpm
  const beat = Math.round(elapsedMs / beatMs)
  const offset = elapsedMs - beat * beatMs
  if (beat >= 0 && beat < calibrationBeats && Math.abs(offset) <= maxOffsetMs && !samples.has(beat)) samples.set(beat, offset)
}

export function calibrationOffset(samples: ReadonlyMap<number, number>) {
  if (samples.size < 4) return undefined
  const sorted = [...samples.values()].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return Math.round((sorted[middle]! + sorted[Math.floor((sorted.length - 1) / 2)]!) / 2)
}
