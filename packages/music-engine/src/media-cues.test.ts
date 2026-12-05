import { expect, it } from 'vitest'
import { currentMediaCue, validMediaCues, youtubeId } from './media-cues'

it('requires increasing chord indices and times within the recording', () => {
  const cues = [{ chord: 0, seconds: 0.5 }, { chord: 2, seconds: 3 }]
  expect(validMediaCues(cues, 3, 5)).toBe(true)
  expect(validMediaCues(cues, 2, 5)).toBe(false)
  expect(validMediaCues(cues, 3, 3)).toBe(false)
  expect(validMediaCues([...cues].reverse(), 3, 5)).toBe(false)
  expect(validMediaCues([{ chord: 0, seconds: Infinity }], 3, 5)).toBe(false)
  expect(currentMediaCue(cues, 0)).toBeUndefined()
  expect(currentMediaCue(cues, 2)).toEqual(cues[0])
  expect(currentMediaCue(cues, 3)).toEqual(cues[1])
})

it('extracts a bare video ID or an ID from a verified YouTube URL', () => {
  const id = 'M7lc1UVf-VE'
  for (const link of [id, 'https://youtu.be/' + id, 'https://www.youtube.com/watch?v=' + id,
    'https://m.youtube.com/shorts/' + id, 'https://www.youtube.com/embed/' + id]) expect(youtubeId(link)).toBe(id)
  for (const link of ['https://youtube.com.example.org/watch?v=' + id, 'http://youtu.be/' + id,
    'https://example.org@youtube.com/watch?v=' + id, 'https://youtube.com/playlist?list=' + id,
    'https://youtu.be/' + id + '/extra']) expect(youtubeId(link)).toBeUndefined()
})
