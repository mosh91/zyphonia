import { z } from 'zod'
import { parseMusicXmlSource } from './musicxml-source'
import { maxBackupBytes } from './backup-limit'
import { isKeyboardRange, maxAbcSize, maxMidiBytes, maxMusicXmlSize, maxSongInput, parseAbc, parseSongChart, readMidiSource, validMediaCues } from '@zyphonia/music-engine'

const id = z.string().min(1).max(180)
const timestamp = z.iso.datetime()

const songIdentity = z.object({
  id, title: z.string().trim().min(1).max(120), createdAt: timestamp,
})
export const songSchema = z.union([songIdentity.extend({
  midi: z.undefined().optional(),
  abc: z.undefined().optional(),
  musicxml: z.undefined().optional(),
  source: z.string().min(1).max(maxSongInput).refine(source => 'chart' in parseSongChart(source)),
}), songIdentity.extend({
  midi: z.literal(true),
  abc: z.undefined().optional(),
  musicxml: z.undefined().optional(),
  source: z.string().max(maxMidiBytes * 2).refine(source => 'file' in readMidiSource(source)),
}), songIdentity.extend({
  abc: z.literal(true),
  midi: z.undefined().optional(),
  musicxml: z.undefined().optional(),
  source: z.string().max(maxAbcSize).refine(source => 'steps' in parseAbc(source)),
}), songIdentity.extend({
  musicxml: z.literal(true),
  midi: z.undefined().optional(),
  abc: z.undefined().optional(),
  source: z.string().max(maxMusicXmlSize).refine(source => 'tracks' in parseMusicXmlSource(source)),
})])
export type LocalSong = z.infer<typeof songSchema>

const planSchema = z.object({
  minutes: z.literal([15, 30, 45, 60]),
  focus: z.enum(['balanced', 'technique', 'theory', 'reading', 'repertoire']),
})
export type PlanPreferences = z.infer<typeof planSchema>

const preferences = z.object({
  plan: planSchema.optional(),
  language: z.enum(['system', 'en', 'es']),
  theme: z.enum(['system', 'light', 'dark']),
  names: z.enum(['language', 'latin', 'american']),
  range: z.object({ low: z.number(), high: z.number() }).refine(isKeyboardRange),
  audio: z.enum(['software', 'hardware', 'both']),
})

const attempt = z.object({
  id, exerciseId: id, version: z.number().int().positive(), createdAt: timestamp,
  errors: z.number().int().nonnegative(), accuracy: z.number().int().min(0).max(100),
})

function uniqueIds(records: { id: string }[]) {
  return new Set(records.map(record => record.id)).size === records.length
}

export const timelineSchema = z.object({
  id,
  source: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('local'), recordingId: id }),
    z.object({ kind: z.literal('youtube'), videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/) }),
  ]),
  cues: z.array(z.object({ chord: z.number(), seconds: z.number() })).max(128)
    .refine(cues => validMediaCues(cues, 128)),
})
export type MediaTimeline = z.infer<typeof timelineSchema>

const backupSchema = z.object({
  format: z.literal('zyphonia-backup'),
  version: z.literal(1),
  createdAt: timestamp,
  settings: preferences,
  songs: z.array(songSchema).refine(uniqueIds),
  attempts: z.array(attempt).refine(uniqueIds),
  timelines: z.array(timelineSchema).refine(uniqueIds).optional(),
})

export type LocalBackup = z.infer<typeof backupSchema>

export function readBackup(text: string): LocalBackup | undefined {
  if (text.length > maxBackupBytes) return undefined
  try {
    const result = backupSchema.safeParse(JSON.parse(text))
    return result.success ? result.data : undefined
  } catch {
    return undefined
  }
}

export function makeBackup(data: Omit<LocalBackup, 'format' | 'version' | 'createdAt'>): LocalBackup {
  return backupSchema.parse({
    ...data, format: 'zyphonia-backup', version: 1, createdAt: new Date().toISOString(),
  })
}
