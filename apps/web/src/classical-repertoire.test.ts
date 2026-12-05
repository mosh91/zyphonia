import { expect, it } from 'vitest'
import { classicalRepertoire, classicalExercise } from './classical-repertoire'

it('builds the exact playable attacks from each excerpt, omitting notated rests', () => {
  const scores = classicalRepertoire.map(classicalExercise)
  expect(scores.map(score => [score.id, score.steps.length])).toEqual([
    ['classical:fur-elise', 12], ['classical:bwv-846', 32], ['classical:k-545', 15],
  ])
  expect(scores[0]?.steps.slice(0, 3)).toEqual([[76], [75], [76]])
  expect(scores[1]?.steps.slice(0, 5)).toEqual([[60], [64], [67], [72], [76]])
  expect(scores[2]?.steps.slice(0, 7)).toEqual([[72], [76], [79], [71], [72], [74], [72]])
})

it('retains written measure lengths, including the eighth-note pickup', () => {
  const units = { '16': 1, '8': 2, q: 4, h: 8 }
  expect(classicalRepertoire.map(item => item.measures.map(bar => bar.reduce(
    (sum, note) => sum + units[note.duration] * (note.dotted ? 1.5 : 1), 0,
  )))).toEqual([[2, 6, 6], [16, 16], [16, 16, 16, 16]])
})
