import { expect, test } from 'vitest'
import { callAddress } from './phone'

test.each([
  ['+216 00 000 000', 'tel:+21600000000'],
  ['(+216) 00-000.000', 'tel:+21600000000'],
  ['00 000 000', 'tel:00000000'],
  // A phone that is set to Arabic.
  ['٠٠ ٠٠٠ ١٢٣', 'tel:00000123'],
  // The nought in brackets is only for callers within the country.
  ['+44 (0)20 0000 0000', 'tel:+442000000000'],
])('a phone calls "%s" as %s', (typed, address) => {
  expect(callAddress(typed)).toBe(address)
})

test.each(['00 000 000 / 00 000 001', '00000000 00000001', '00 000 000 ext. 5', 'after six', '12', '+', '00+216'])(
  'nobody can press "%s": it is not one number',
  (typed) => {
    expect(callAddress(typed)).toBeUndefined()
  },
)
