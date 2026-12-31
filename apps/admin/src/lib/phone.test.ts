import { describe, expect, test } from 'vitest'
import { callAddress } from './phone'

// Numbers that nobody has: Ofcom and Arcep keep some for films. Tunisia keeps none, so its numbers here begin with 00.
const [london, mobile, paris] = ['tel:+442079460000', 'tel:+447700900123', 'tel:+33639980012'] as const

describe('what a phone calls when somebody presses a number', () => {
  test.each([
    ['+216 00 000 123'],
    ['(+216) 00-000.123'],
    ['00216 00 000 123'],
    // Without a plus these are eleven digits. A phone would call the first eight of them.
    ['216 00 000 123'],
    ['21600000123'],
    // As it is typed at home.
    ['00 000 123'],
    // A phone that is set to Arabic.
    ['٠٠ ٠٠٠ ١٢٣'],
    ['+٢١٦ ٠٠ ٠٠٠ ١٢٣'],
  ])('an order from Tunisia: "%s"', (typed) => {
    expect(callAddress(typed, 'tn')).toBe('tel:+21600000123')
  })

  // The nought is only for callers within the country, so it goes wherever it stands behind the code.
  test.each([
    ['+33 6 39 98 00 12', paris],
    ['+33 06 39 98 00 12', paris],
    ['(+33) (0)6 39 98 00 12', paris],
    ['+33.(0)6.39.98.00.12', paris],
    ['0033 (0)6 39 98 00 12', paris],
    ['0033 6 39 98 00 12', paris],
    ['33 6 39 98 00 12', paris],
    ['+44 7700 900123', mobile],
    ['+44 07700 900123', mobile],
    ['+44 (0)20 7946 0000', london],
    ['0044 020 7946 0000', london],
    ['44 20 7946 0000', london],
  ])('a number with its country says the same on every order: "%s" is %s', (typed, address) => {
    for (const country of ['tn', 'fr', 'gb'] as const) expect(callAddress(typed, country)).toBe(address)
  })

  test.each([
    ['fr', '06 39 98 00 12', paris],
    ['gb', '07700 900123', mobile],
    ['gb', '(020) 7946 0000', london],
    // A few towns have one digit less.
    ['gb', '01632 96000', 'tel:+44163296000'],
  ] as const)(
    'a number without its country has the form of the order’s own: %s, "%s" is %s',
    (country, typed, address) => {
      expect(callAddress(typed, country)).toBe(address)
    },
  )

  test.each([
    // The form of another country than that of the order.
    ['tn', '06 39 98 00 12'],
    ['tn', '07700 900123'],
    ['fr', '00 000 123'],
    ['fr', '07700 900123'],
    ['gb', '00 000 123'],
    // Without its nought, a digit too few, one too many.
    ['fr', '6 39 98 00 12'],
    ['fr', '+33 06 39 98 00 1'],
    ['fr', '+33 00 39 98 00 12'],
    ['tn', '216 00 000 12'],
    ['tn', '+216 00 000 1234'],
    ['tn', '+216 (0) 00 000 123'],
    // A country in which the shop does not sell: nobody here knows where a nought belongs.
    ['tn', '+99 000 000 000'],
    // No number, or two of them.
    ['tn', '00 000 000 / 00 000 001'],
    ['tn', '00000000 00000001'],
    ['tn', '00 000 000 ext. 5'],
    ['tn', 'after six'],
    ['tn', '12'],
    ['tn', '+'],
    ['tn', '00+21600000123'],
    ['tn', '++21600000123'],
  ] as const)('nobody can press it, on an order from %s: "%s"', (country, typed) => {
    expect(callAddress(typed, country)).toBeUndefined()
  })
})
