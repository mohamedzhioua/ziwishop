import { createFormatter } from 'use-intl/core'
import { expect, test } from 'vitest'
import { changeText, piecesFrom, piecesText } from './pieces'

test.each([
  ['5', 5],
  [' 012 ', 12],
  ['0', 0],
  // The API says why this one is wrong.
  ['-2', -2],
  // Some phones that are set to Arabic give only these digits.
  ['١٢٠', 120],
])('reads "%s" as %i pieces', (typed, pieces) => {
  expect(piecesFrom(typed)).toBe(pieces)
})

test.each(['1.000', '1,000', '1 000', '5,5', '٥٫٥', '5.0', '1e3', '0x10', '+5', '5 pieces', 'five', ' '])(
  'takes "%s" for no number of pieces',
  (typed) => {
    expect(piecesFrom(typed)).toBeNaN()
  },
)

test('writes a number and a change in the digits 0 to 9, and a change with its sign', () => {
  const written = (['ar', 'fr', 'en'] as const).map((locale) => {
    const format = createFormatter({ locale })
    return [piecesText(format, 1234), changeText(format, 5), changeText(format, -2)].map((text) =>
      // Arabic puts an invisible sign for the direction in front, and French a space that does not break.
      text.replaceAll(/[\u200e\u200f]/g, '').replaceAll(/\s/g, ' '),
    )
  })
  expect(written).toEqual([
    ['1,234', '+5', '-2'],
    ['1 234', '+5', '-2'],
    ['1,234', '+5', '-2'],
  ])
})
