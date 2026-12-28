import { expect, test } from 'vitest'
import { wholeNumberFrom } from './wholeNumber'

test.each([
  ['80', 80],
  [' 080 ', 80],
  ['0', 0],
  // Some phones that are set to Arabic give only these digits.
  ['١٧٨', 178],
])('reads "%s" as %i', (typed, number) => {
  expect(wholeNumberFrom(typed)).toBe(number)
})

test.each(['1.78', '1,78', '١٫٧٨', '-5', '80%', '1e2', '178 cm', 'x', '', ' ', '1234567890'])(
  'takes "%s" for no whole number',
  (typed) => {
    expect(wholeNumberFrom(typed)).toBeNull()
  },
)
