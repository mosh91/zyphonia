import { z } from 'zod'
import { maxBackupBytes } from './backup-limit'
import { isKeyboardRange, maxSongInput, parseSongChart } from '@zyphonia/music-engine'

const id = z.string().min(1).max(180)
const timestamp = z.iso.datetime()

export const songSchema = z.object({
  id, title: z.string().trim().min(1).max(120), createdAt: timestamp,
  source: z.string().min(1).max(maxSongInput).refine(source => 'chart' in parseSongChart(source)),
})
export type LocalSong = z.infer<typeof songSchema>

const preferences = z.object({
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

const backupSchema = z.object({
  format: z.literal('zyphonia-backup'),
  version: z.literal(1),
  createdAt: timestamp,
  settings: preferences,
  songs: z.array(songSchema).refine(uniqueIds),
  attempts: z.array(attempt).refine(uniqueIds),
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
