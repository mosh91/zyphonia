import { z } from 'zod'
import { backingPatterns, instruments, keyboardModes, validBackingTempo, type StudioMix } from '@zyphonia/music-engine'

const percent = z.number().int().min(0).max(100)
const channel = z.object({ level: percent, muted: z.boolean() })

export const studioMixSchema: z.ZodType<StudioMix> = z.object({
  mode: z.enum(keyboardModes),
  splitNote: z.number().int().min(1).max(127),
  secondInstrumentId: z.literal(instruments.map(item => item.id)),
  master: percent,
  primary: channel,
  secondary: channel,
  backing: channel.extend({
    pattern: z.enum(backingPatterns), key: z.number().int().min(0).max(11), bpm: z.number().refine(validBackingTempo),
  }),
})
