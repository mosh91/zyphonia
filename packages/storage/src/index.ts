import Dexie, { liveQuery, type EntityTable } from 'dexie'
import { defaultStudioMix, instrumentFor, isKeyboardRange, type InstrumentId, type KeyboardRange, type NoteNames, type StudioMix } from '@zyphonia/music-engine'

import type { LocalBackup, LocalSong, MediaTimeline, PlanPreferences, SavedMidiTake } from './backup'
import type { PerformanceSetlist, StudioPreset } from './performance-schema'

type StudioMixSchema = typeof import('./studio-mix-schema').studioMixSchema

export type { LocalBackup, LocalSong, MediaTimeline, SavedMidiTake } from './backup'
export type { PerformanceLibrary, PerformanceSetlist, StudioPreset } from './performance-schema'
export { maxBackupBytes } from './backup-limit'
export { performanceNameLimit, setlistCueLimit } from './performance-limits'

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
  presets!: EntityTable<StudioPreset, 'id'>
  setlists!: EntityTable<PerformanceSetlist, 'id'>

  constructor(name = 'zyphonia') {
    super(name)
    this.version(1).stores({ settings: 'key', attempts: 'id, [exerciseId+version+createdAt]' })
    this.version(2).stores({ songs: 'id, createdAt' })
    this.version(3).stores({ audioLibrary: 'id, createdAt' })
    this.version(4).stores({ timelines: 'id' })
    this.version(5).stores({ midiTakes: 'id, createdAt' })
    this.version(6).stores({ presets: 'id, updatedAt', setlists: 'id, updatedAt' })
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

  performanceLibrary() {
    return liveQuery(() => this.transaction('r', this.presets, this.setlists, async () => ({
      presets: await this.presets.orderBy('updatedAt').reverse().toArray(),
      setlists: await this.setlists.orderBy('updatedAt').reverse().toArray(),
    })))
  }

  loadPerformance(id: string) {
    return this.transaction('r', this.presets, this.setlists, async () => {
      const setlist = await this.setlists.get(id)
      if (!setlist) return undefined
      const presets = await this.presets.bulkGet(setlist.cues.map(cue => cue.presetId))
      const cues = setlist.cues.flatMap((cue, index) => {
        const preset = presets[index]
        return preset ? [{ ...cue, preset }] : []
      })
      if (!cues.length || cues.length !== setlist.cues.length) return undefined
      return { title: setlist.title, cues }
    })
  }

  async savePreset(preset: StudioPreset, editing: boolean) {
    const { studioPresetSchema } = await import('./performance-schema')
    const value = studioPresetSchema.parse(preset)
    if (editing) return (await this.presets.update(value.id, value)) > 0
    await this.presets.add(value)
    return true
  }

  removePreset(id: string) {
    return this.transaction('rw', this.presets, this.setlists, async () => {
      if (await this.setlists.filter(setlist => setlist.cues.some(cue => cue.presetId === id)).first()) return false
      await this.presets.delete(id)
      return true
    })
  }

  async saveSetlist(setlist: PerformanceSetlist, editing: boolean) {
    const { performanceSetlistSchema } = await import('./performance-schema')
    const value = performanceSetlistSchema.parse(setlist)
    return this.transaction('rw', this.presets, this.setlists, async () => {
      const presets = await this.presets.bulkGet(value.cues.map(cue => cue.presetId))
      if (!presets.every(Boolean)) return false
      if (editing) return (await this.setlists.update(value.id, value)) > 0
      await this.setlists.add(value)
      return true
    })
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
    return this.transaction('r', [this.settings, this.songs, this.attempts, this.timelines, this.midiTakes, this.presets, this.setlists], async () => {
      const [settings, songs, attempts, timelines, midiTakes, presets, setlists] = await Promise.all([
        this.readSettings(studioMixSchema), this.songs.toArray(), this.attempts.toArray(), this.timelines.toArray(), this.midiTakes.toArray(),
        this.presets.toArray(), this.setlists.toArray(),
      ])
      return makeBackup({ settings, songs, attempts, timelines, midiTakes, presets, setlists })
    })
  }

  async restoreBackup(backup: LocalBackup) {
    const { studioMixSchema } = await import('./studio-mix-schema')
    return this.transaction('rw', [this.settings, this.songs, this.attempts, this.timelines, this.midiTakes, this.presets, this.setlists], async () => {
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
      const presets = backup.presets ?? []
      const setlists = backup.setlists ?? []
      const existingPresets = await this.presets.bulkGet(presets.map(preset => preset.id))
      await this.presets.bulkAdd(presets.filter((_, index) => !existingPresets[index]))
      const existingSetlists = await this.setlists.bulkGet(setlists.map(setlist => setlist.id))
      await this.setlists.bulkAdd(setlists.filter((_, index) => !existingSetlists[index]))
      await this.saveSettings(settings)
      return settings
    })
  }
}

export { parseMusicXmlSource } from './musicxml-source'
