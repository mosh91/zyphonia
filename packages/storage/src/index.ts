import Dexie, { type EntityTable } from 'dexie'
import { isKeyboardRange, type KeyboardRange, type NoteNames } from '@zyphonia/music-engine'

export type Settings = {
  language: 'system' | 'en' | 'es'
  theme: 'system' | 'light' | 'dark'
  names: 'language' | NoteNames
  range: KeyboardRange
  audio: 'software' | 'hardware' | 'both'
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

export const defaults: Settings = {
  language: 'system', theme: 'system', names: 'language',
  range: { low: 48, high: 72 }, audio: 'software', midiId: '',
}

export class LocalStore extends Dexie {
  settings!: EntityTable<{ key: 'preferences'; value: Settings }, 'key'>
  attempts!: EntityTable<Attempt, 'id'>

  constructor(name = 'zyphonia') {
    super(name)
    this.version(1).stores({ settings: 'key', attempts: 'id, [exerciseId+version+createdAt]' })
  }

  async loadSettings(): Promise<Settings> {
    const record = await this.settings.get('preferences')
    const settings = { ...defaults, ...record?.value }
    return { ...settings, range: isKeyboardRange(settings.range) ? settings.range : defaults.range }
  }

  async saveSettings(value: Settings) {
    await this.settings.put({ key: 'preferences', value })
  }

  latestAttempt(exerciseId: string, version: number) {
    return this.attempts.where('[exerciseId+version+createdAt]')
      .between([exerciseId, version, Dexie.minKey], [exerciseId, version, Dexie.maxKey], true, true)
      .last()
  }

  async saveAttempt(attempt: Attempt) {
    await this.attempts.add(attempt)
  }
}
