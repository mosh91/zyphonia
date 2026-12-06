import Dexie, { liveQuery, type EntityTable } from 'dexie'
import { defaultStudioMix, instrumentFor, isKeyboardRange, type InstrumentId, type KeyboardRange, type NoteNames, type StudioMix } from '@zyphonia/music-engine'

import type { LocalBackup, LocalSong, MediaTimeline, PlanPreferences, SavedMidiTake } from './backup'

type StudioMixSchema = typeof import('./studio-mix-schema').studioMixSchema

export type { LocalBackup, LocalSong, MediaTimeline, SavedMidiTake } from './backup'
export { maxBackupBytes } from './backup-limit'

export async function readBackup(text: string) {
  const { readBackup } = await import('./backup')
  return readBackup(text)
}

export type Settings = {
  language: 'system' | 'en' | 'es'
  theme: 'system' | 'light' | 'dark'
  names: 'language' | NoteNames
  range: KeyboardRange
  audio: 'software' | 'hardware' | 'both'
  instrumentId: InstrumentId
  studioMix: StudioMix
  plan: PlanPreferences
  timingOffsetMs: number
  midiId: string
}

export type Attempt = {
  id: string
  exerciseId: string
  version: number
  createdAt: string
  errors: number
  accuracy: number
}

export type LocalRecording = {
  id: string
  title: string
  filename: string
  createdAt: string
  duration: number
  audio: Blob
}

export type LocalRecordingInfo = Omit<LocalRecording, 'audio'>

export const defaults: Settings = {
  plan: { minutes: 30, focus: 'balanced' }, studioMix: defaultStudioMix,
  language: 'system', theme: 'system', names: 'language',
  range: { low: 48, high: 72 }, audio: 'software', instrumentId: 'triangle', midiId: '', timingOffsetMs: 0,
}

export class LocalStore extends Dexie {
  settings!: EntityTable<{ key: 'preferences'; value: Settings }, 'key'>
  attempts!: EntityTable<Attempt, 'id'>

  songs!: EntityTable<LocalSong, 'id'>
  audioLibrary!: EntityTable<LocalRecording, 'id'>
  timelines!: EntityTable<MediaTimeline, 'id'>
  midiTakes!: EntityTable<SavedMidiTake, 'id'>

  constructor(name = 'zyphonia') {
    super(name)
    this.version(1).stores({ settings: 'key', attempts: 'id, [exerciseId+version+createdAt]' })
    this.version(2).stores({ songs: 'id, createdAt' })
    this.version(3).stores({ audioLibrary: 'id, createdAt' })
    this.version(4).stores({ timelines: 'id' })
    this.version(5).stores({ midiTakes: 'id, createdAt' })
  }

  loadSettings(): Promise<Settings> {
    return this.readSettings()
  }

  private async readSettings(mixSchema?: StudioMixSchema): Promise<Settings> {
    const record = await this.settings.get('preferences')
    const settings = { ...defaults, ...record?.value }
    const storedMix = record?.value.studioMix
    const schema = storedMix === undefined ? undefined : mixSchema ?? (await import('./studio-mix-schema')).studioMixSchema
    return { ...settings, instrumentId: instrumentFor(settings.instrumentId).id,
      studioMix: schema?.safeParse(storedMix).data ?? defaultStudioMix,
      range: isKeyboardRange(settings.range) ? settings.range : defaults.range }
  }

  async saveSettings(value: Settings) {
    await this.settings.put({ key: 'preferences', value })
  }

  latestAttempt(exerciseId: string, version: number) {
    return this.attempts.where('[exerciseId+version+createdAt]')
      .between([exerciseId, version, Dexie.minKey], [exerciseId, version, Dexie.maxKey], true, true)
      .last()
  }

  practiceHistory() {
    return liveQuery(() => this.transaction('r', this.attempts, this.songs, async () => ({
      attempts: await this.attempts.toArray(),
      songs: (await this.songs.toArray()).map(({ id, title, midi, abc, musicxml }) => ({ id, title, midi, abc, musicxml })),
    })))
  }

  recordings() {
    return liveQuery(() => this.audioLibrary.orderBy('createdAt').reverse()
      .toArray(row => row.map(({ id, title, filename, createdAt, duration }) => ({ id, title, filename, createdAt, duration }))))
  }

  listMidiTakes() {
    return liveQuery(() => this.midiTakes.orderBy('createdAt').reverse()
      .toArray(rows => rows.map(({ id, createdAt, events }) => ({ id, createdAt, duration: events.at(-1)?.[0] ?? 0 }))))
  }

  async saveAttempt(attempt: Attempt) {
    await this.attempts.put(attempt)
  }

  async saveSong(song: LocalSong) {
    const { songSchema } = await import('./backup')
    await this.songs.add(songSchema.parse(song))
  }

  async exportBackup() {
    const [{ makeBackup }, { studioMixSchema }] = await Promise.all([import('./backup'), import('./studio-mix-schema')])
    return this.transaction('r', this.settings, this.songs, this.attempts, this.timelines, this.midiTakes, async () => {
      const [settings, songs, attempts, timelines, midiTakes] = await Promise.all([
        this.readSettings(studioMixSchema), this.songs.toArray(), this.attempts.toArray(), this.timelines.toArray(), this.midiTakes.toArray(),
      ])
      return makeBackup({ settings, songs, attempts, timelines, midiTakes })
    })
  }

  async restoreBackup(backup: LocalBackup) {
    const { studioMixSchema } = await import('./studio-mix-schema')
    return this.transaction('rw', this.settings, this.songs, this.attempts, this.timelines, this.midiTakes, async () => {
      const { midiId, timingOffsetMs, plan, instrumentId, studioMix } = await this.readSettings(studioMixSchema)
      const settings = { ...backup.settings, midiId, timingOffsetMs, plan: backup.settings.plan ?? plan,
        instrumentId: backup.settings.instrumentId ?? instrumentId, studioMix: backup.settings.studioMix ?? studioMix }
      const [songs, attempts] = await Promise.all([
        this.songs.bulkGet(backup.songs.map(song => song.id)),
        this.attempts.bulkGet(backup.attempts.map(attempt => attempt.id)),
      ])
      await this.songs.bulkAdd(backup.songs.filter((_, index) => !songs[index]))
      await this.attempts.bulkAdd(backup.attempts.filter((_, index) => !attempts[index]))
      const timelines = backup.timelines ?? []
      const existing = await this.timelines.bulkGet(timelines.map(item => item.id))
      await this.timelines.bulkAdd(timelines.filter((_, index) => !existing[index]))
      const midiTakes = backup.midiTakes ?? []
      const existingTakes = await this.midiTakes.bulkGet(midiTakes.map(item => item.id))
      await this.midiTakes.bulkAdd(midiTakes.filter((_, index) => !existingTakes[index]))
      await this.saveSettings(settings)
      return settings
    })
  }
}

export { parseMusicXmlSource } from './musicxml-source'
