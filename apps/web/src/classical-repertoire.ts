import type { PatientExercise } from '@zyphonia/learning-engine'

export type StaffEvent = {
  pitch?: number
  duration: '16' | '8' | 'q' | 'h'
  dotted?: boolean
}
export type ClassicalExcerpt = {
  id: string
  title: string
  attribution: string
  scope: string
  source: string
  meter: string
  measures: readonly (readonly StaffEvent[])[]
}

const sixteenths = (...pitches: number[]): StaffEvent[] => pitches.map(pitch => ({ pitch, duration: '16' }))

export const classicalRepertoire: readonly ClassicalExcerpt[] = [
  {
    id: 'fur-elise',
    title: 'furElise',
    attribution: 'Ludwig van Beethoven · WoO 59',
    scope: 'eliseExcerpt',
    source: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931',
    meter: '3/8',
    measures: [
      sixteenths(76, 75),
      sixteenths(76, 75, 76, 71, 74, 72),
      [{ pitch: 69, duration: '8' }, { duration: '16' }, ...sixteenths(60, 64, 69)],
    ],
  },
  {
    id: 'bwv-846',
    title: 'bachPrelude',
    attribution: 'Johann Sebastian Bach · BWV 846',
    scope: 'bachExcerpt',
    source: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5',
    meter: '4/4',
    measures: [
      sixteenths(60, 64, 67, 72, 76, 67, 72, 76, 60, 64, 67, 72, 76, 67, 72, 76),
      sixteenths(60, 62, 69, 74, 77, 69, 74, 77, 60, 62, 69, 74, 77, 69, 74, 77),
    ],
  },
  {
    id: 'k-545',
    title: 'mozartSonata',
    attribution: 'Wolfgang Amadeus Mozart · K. 545',
    scope: 'mozartExcerpt',
    source: 'https://vmirror.imslp.org/files/imglnks/usimg/a/a9/IMSLP56442-PMLP01855-Mozart_Werke_Breitkopf_Serie_20_KV545.pdf#page=1',
    meter: '4/4',
    measures: [
      [{ pitch: 72, duration: 'h' }, { pitch: 76, duration: 'q' }, { pitch: 79, duration: 'q' }],
      [{ pitch: 71, duration: 'q', dotted: true }, ...sixteenths(72, 74), { pitch: 72, duration: 'q' }, { duration: 'q' }],
      [{ pitch: 81, duration: 'h' }, { pitch: 79, duration: 'q' }, { pitch: 84, duration: 'q' }],
      [{ pitch: 79, duration: 'q' }, { pitch: 77, duration: '8' }, ...sixteenths(76, 77), { pitch: 76, duration: 'q' }, { duration: 'q' }],
    ],
  },
]

export function classicalExercise(excerpt: ClassicalExcerpt): PatientExercise {
  return {
    id: 'classical:' + excerpt.id, version: 1,
    steps: excerpt.measures.flatMap(measure => measure.flatMap(event => event.pitch === undefined ? [] : [[event.pitch]])),
  }
}
