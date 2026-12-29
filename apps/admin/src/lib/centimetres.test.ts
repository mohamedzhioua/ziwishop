import { createFormatter } from 'use-intl/core'
import { expect, test } from 'vitest'
import { millimetresFrom, typedCentimetres } from './centimetres'

test.each([
  ['52.5', 525],
  ['52,5', 525],
  [' 104 ', 1040],
  ['104.0', 1040],
  ['٥٢٫٥', 525],
  ['0.5', 5],
  ['', null],
  ['  ', null],
  // None of these is a measure. 0 is refused, and no empty cell takes their place.
  ['0', 0],
  ['52.55', 0],
  ['1.040,5', 0],
  ['-5', 0],
  ['about 52', 0],
  ['52 cm', 0],
])('"%s" is %s millimetres', (typed, millimetres) => {
  expect(millimetresFrom(typed)).toBe(millimetres)
})

test.each([
  ['en', '52.5'],
  ['fr', '52,5'],
  ['ar', '52.5'],
] as const)('what the field shows in %s is read again as the same number', (locale, shown) => {
  const format = createFormatter({ locale })
  expect(typedCentimetres(format, 525)).toBe(shown)
  for (const millimetres of [5, 525, 1040, 12345]) {
    expect(millimetresFrom(typedCentimetres(format, millimetres))).toBe(millimetres)
  }
})
