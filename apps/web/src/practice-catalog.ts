import type { TFunction } from 'i18next'
import { firstExercise, noteExercise, readingExercise, type PracticeArea } from '@zyphonia/learning-engine'
import type { Attempt, LocalSong } from '@zyphonia/storage'
import { classicalExercise, classicalRepertoire } from './classical-repertoire'
import { repertoire } from './repertoire'

export const timedTempos = [60, 80, 100, 120]
export function chartShift(value: string | null) {
  const shift = Number(value)
  return Number.isInteger(shift) && Math.abs(shift) <= 11 ? shift : 0
}

export type Activity = { id: string; version: number; area: PracticeArea; title: string; path: string }
export type PracticeHistory = { attempts: Attempt[]; songs: Pick<LocalSong, 'id' | 'title' | 'midi' | 'abc' | 'musicxml'>[] }

export function practiceCatalog({ attempts, songs }: PracticeHistory, t: TFunction) {
  const activities = new Map<string, Activity>()
  function add(activity: Activity) { activities.set(activity.id, activity) }
  add({ ...noteExercise, area: 'technique', title: t('keyboardLesson'), path: '/learn/keyboard' })
  add({ ...firstExercise, area: 'theory', title: t('chordLesson'), path: '/learn' })
  add({ ...readingExercise, area: 'reading', title: t('readingLesson'), path: '/learn/reading' })
  for (const bpm of timedTempos) add({
    id: 'timed-keyboard-' + bpm, version: 1, area: 'technique',
    title: t('planTimedTitle', { bpm }), path: '/learn/timed?bpm=' + bpm,
  })
  const titles = new Map(songs.filter(song => !song.midi && !song.abc && !song.musicxml).map(song => [song.id, song.title]))
  for (const song of repertoire) titles.set(song.id, t(song.titleKey))
  function addSong(id: string, shift: number, title: string) {
    const query = new URLSearchParams({ song: id, shift: String(shift) })
    add({ id: `song:${id}:${shift}`, version: 1, area: 'repertoire', path: '/learn/songs?' + query,
      title: shift ? t('planSongShift', { title, shift: shift > 0 ? '+' + shift : shift }) : title })
  }
  for (const [id, title] of titles) addSong(id, 0, title)
  for (const { exerciseId } of attempts) {
    if (activities.has(exerciseId)) continue
    const parts = /^song:([\s\S]+):(-?\d+)$/.exec(exerciseId)
    if (!parts) continue
    const title = titles.get(parts[1]!)
    const shift = chartShift(parts[2]!)
    if (title && String(shift) === parts[2]) addSong(parts[1]!, shift, title)
  }
  for (const excerpt of classicalRepertoire) {
    const { id, version } = classicalExercise(excerpt)
    add({ id, version, area: 'repertoire', title: t(excerpt.title), path: '/learn/songs/classical/' + excerpt.id })
  }
  const noteSongs = new Map(songs.filter(song => song.midi || song.abc || song.musicxml).map(song => [song.id, song]))
  for (const { exerciseId } of attempts) {
    if (activities.has(exerciseId)) continue
    const parts = /^(midi|abc|musicxml):([\s\S]+):(\d+):(\d+)$/.exec(exerciseId)
    if (!parts) continue
    const [, format, id, track, section] = parts
    const song = noteSongs.get(id!)
    if (!song || (format !== 'midi' && format !== 'abc' && format !== 'musicxml') || !song[format]) continue
    if ((format === 'abc' && track !== '0') || Number(track) >= 64 || Number(section) >= 128) continue
    const query = new URLSearchParams({ song: id!, track: track!, section: section! })
    add({ id: exerciseId, version: 1, area: 'repertoire', path: '/learn/songs?' + query,
      title: t(format + 'ReviewTitle', { title: song.title, track: Number(track) + 1, section: Number(section) + 1 }) })
  }
  return activities
}
