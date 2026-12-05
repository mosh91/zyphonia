import { expect, it } from 'vitest'
import { maxAbcSize, parseAbc } from './abc'

it('maps octaves, chords, rests, note lengths and measure accidentals', () => {
  const tune = "X:1\nT:Short tune\nM:4/4\nL:1/8\nK:G\nC, F/2 =F f G2/3 z2 | F [GBd]2 c' |]"
  expect(parseAbc(tune)).toEqual({ title: 'Short tune', steps: [
    [48], [66], [65], [77], [67], [66], [67, 71, 74], [84],
  ] })
})

it('handles minor keys, double accidentals, and no key signature', () => {
  expect(parseAbc('K:Bbm\nB E G A __A | A')).toMatchObject({ steps: [[70], [63], [66], [68], [67], [68]] })
  expect(parseAbc('K:none\n^C C | C')).toMatchObject({ steps: [[61], [61], [60]] })
})

it('rejects unsupported pitch or sequence directives instead of silently changing the tune', () => {
  for (const text of ['K:C\n|: C D :|', 'K:C\nV:1\nC', 'K:C\nC-C', 'K:D octave=1\nC',
    'K:C\nI:abc-pitch written\nC', 'K:C\nC [K:G] F', 'K:C\nC\nX:2\nK:C\nD']) {
    expect(parseAbc(text)).toEqual({ error: 'unsupported' })
  }
  expect(parseAbc('T:Missing key\nC')).toEqual({ error: 'invalid' })
  expect(parseAbc('K:C\nz2')).toEqual({ error: 'noNotes' })
  expect(parseAbc('C'.repeat(maxAbcSize + 1))).toEqual({ error: 'tooLarge' })
})
