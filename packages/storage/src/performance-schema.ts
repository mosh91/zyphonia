import { z } from 'zod'
import { instruments } from '@zyphonia/music-engine'
import { studioMixSchema } from './studio-mix-schema'
import { performanceNameLimit, setlistCueLimit } from './performance-limits'

const id = z.string().regex(/^[\w-]{1,80}$/)
const title = z.string().trim().min(1).max(performanceNameLimit)
const record = z.object({ id, title, updatedAt: z.iso.datetime() })

export const studioPresetSchema = record.extend({
  instrumentId: z.literal(instruments.map(item => item.id)),
  studioMix: studioMixSchema,
})

export const performanceSetlistSchema = record.extend({
  cues: z.array(z.object({ id, title, presetId: id })).min(1).max(setlistCueLimit)
    .refine(cues => new Set(cues.map(cue => cue.id)).size === cues.length),
})

export type StudioPreset = z.infer<typeof studioPresetSchema>
export type PerformanceSetlist = z.infer<typeof performanceSetlistSchema>
export type PerformanceLibrary = { presets: StudioPreset[]; setlists: PerformanceSetlist[] }
