import { expect, it } from 'vitest'
import { readDisplayMessage, validDisplayId } from './performance-display'

const cue = { setlist: 'Recital', current: 'Prelude', upcoming: 'Waltz', position: 1, total: 2,
  performing: true, language: 'en', theme: 'dark' }
const data = { version: 1, type: 'cue', cue }

it('validates display channels and accepts only the defined message types', () => {
  expect(validDisplayId('3b8c9281-e51f-41a6-8b09-7e9608913763')).toBe(true)
  expect(validDisplayId('Recital')).toBe(false)
  expect(readDisplayMessage(data)).toEqual(data)
  expect(readDisplayMessage({ version: 1, type: 'request' })).toEqual({ version: 1, type: 'request' })
  expect(readDisplayMessage({ version: 1, type: 'presence' })).toEqual({ version: 1, type: 'presence' })
  expect(readDisplayMessage({ version: 1, type: 'end' })).toEqual({ version: 1, type: 'end' })
  expect(readDisplayMessage({ ...data, version: 2 })).toBeUndefined()
  expect(readDisplayMessage({ version: 1, type: 'next' })).toBeUndefined()
})

it('checks title limits, ordering, locale and theme before rendering any message', () => {
  const patches = [{ current: ' ' }, { upcoming: null }, { position: 2 }, { total: 51 }, { total: 1.5 },
    { current: 'x'.repeat(81) }, { language: 'fr' }, { theme: 'custom' }, { performing: 'true' }]
  for (const patch of patches) expect(readDisplayMessage({ ...data, cue: { ...cue, ...patch } })).toBeUndefined()
  const finale = { ...cue, position: 2, upcoming: null }
  expect(readDisplayMessage({ ...data, cue: { ...finale, midiId: 'ignored' } })).toEqual({ ...data, cue: finale })
})
