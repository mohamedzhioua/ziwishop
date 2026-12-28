import { createFormatter } from 'use-intl/core'
import { expect, test } from 'vitest'
import type { Language } from '../app/languages'
import { inTwoWays, priceFrom, priceText, typedPrice } from './price'

// Arabic puts an invisible sign for the direction in front, and French a space that does not break. Neither is the matter here.
const text = (locale: Language, amount: number, currency: string) =>
  priceText(createFormatter({ locale }), { amount, currency })
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s/g, ' ')

test('a price has the decimals of its currency: two for the euro and the pound, three for the Tunisian dinar', () => {
  expect(text('en', 1999, 'EUR')).toBe('€19.99')
  expect(text('fr', 1999, 'EUR')).toBe('19,99 €')
  expect(text('ar', 1999, 'EUR')).toBe('19.99 €')
  expect(text('en', 1999, 'GBP')).toBe('£19.99')
  expect(text('fr', 1999, 'GBP')).toBe('19,99 £GB')
  expect(text('ar', 1999, 'GBP')).toBe('19.99 UK£')
  expect(text('en', 19990, 'TND')).toBe('TND 19.990')
  expect(text('fr', 19990, 'TND')).toBe('19,990 TND')
  expect(text('ar', 19990, 'TND')).toBe('19.990 د.ت.')
})

test('in Arabic the sign of the pound stays beside its letters: an unseen mark stands behind it', () => {
  expect(priceText(createFormatter({ locale: 'ar' }), { amount: 1999, currency: 'GBP' })).toMatch(/UK£\u200e$/)
})

test.each([
  ['59,90', 'EUR', 5990],
  ['59.90', 'EUR', 5990],
  ['19.990', 'TND', 19990],
  ['19,990', 'TND', 19990],
  // Fewer decimals are filled up, never shifted.
  ['59', 'EUR', 5900],
  ['59,9', 'EUR', 5990],
  ['59,9', 'TND', 59900],
  ['59,5', 'EUR', 5950],
  ['59,5', 'GBP', 5950],
  ['59,5', 'TND', 59500],
  // 59 dinars and 500 millimes, which the field and the list then show. Never 59 thousand dinars.
  ['59.500', 'TND', 59500],
  ['59500', 'TND', 59_500_000],
  ['1250', 'JPY', 1250],
  ['0', 'EUR', 0],
  ['0,05', 'EUR', 5],
  [' 0059.90 ', 'EUR', 5990],
  // These two go wrong for whoever multiplies: 1.15 * 100 is 114.99999999999999, and 1.005 * 1000 is 1004.9999999999999.
  ['1.15', 'EUR', 115],
  ['1.005', 'TND', 1005],
])('reads "%s" in %s as %i of its smallest coins', (typed, currency, amount) => {
  expect(priceFrom(typed, currency)).toEqual({ amount, currency })
})

test.each([
  // One decimal too many. It could also be a thousand two hundred and fifty.
  ['1.250', 'EUR'],
  ['1,250', 'EUR'],
  ['59.999', 'EUR'],
  ['59.500', 'EUR'],
  ['59.500', 'GBP'],
  ['19.9900', 'TND'],
  ['1250.0', 'JPY'],
  ['1.250,00', 'EUR'],
  ['1,250.00', 'EUR'],
  ['1 250', 'EUR'],
  ['', 'EUR'],
  ['  ', 'EUR'],
  ['59,', 'EUR'],
  [',90', 'EUR'],
  ['-5', 'EUR'],
  ['1e3', 'EUR'],
  ['0x10', 'EUR'],
  ['59.90 €', 'EUR'],
  ['free', 'EUR'],
])('takes "%s" for no price in %s', (typed, currency) => {
  expect(priceFrom(typed, currency)).toBeNull()
})

// Some phones that are set to Arabic give only these digits, and their own sign for the decimals.
test.each([
  ['٥٩٫٩٠', 'EUR', 5990],
  ['١٩٫٩٩٠', 'TND', 19990],
  ['٥٩٫٥', 'TND', 59500],
  ['٥٩٫٥', 'GBP', 5950],
  ['٠١٢٣٤٥٦٧٨٩', 'JPY', 123_456_789],
  ['٥٩.٩٠', 'EUR', 5990],
])('reads "%s", in Arabic digits, in %s as %i of its smallest coins', (typed, currency, amount) => {
  expect(priceFrom(typed, currency)).toEqual({ amount, currency })
})

test.each([
  ['one decimal too many', '١٫٢٥٠'],
  ['the Arabic sign for thousands', '١٬٢٥٠'],
  ['the digits of Persian', '۵۹٫۹۰'],
])('takes a price with %s for none', (_, typed) => {
  expect(priceFrom(typed, 'EUR')).toBeNull()
})

// In dinars "1,250" is a price, and it could also be a thousand two hundred and fifty of them.
test.each([
  ['1,250', { dinars: 1, millimes: 250, whole: 1250 }],
  ['1.250', { dinars: 1, millimes: 250, whole: 1250 }],
  ['١٫٢٥٠', { dinars: 1, millimes: 250, whole: 1250 }],
  [' 59.500 ', { dinars: 59, millimes: 500, whole: 59_500 }],
  ['199,005', { dinars: 199, millimes: 5, whole: 199_005 }],
  ['1250', null],
  ['1,25', null],
  ['1250,000', null],
  ['1,2500', null],
  ['1,250,000', null],
  ['', null],
])('says how "%s" was read in dinars, only when it can be meant in two ways', (typed, parts) => {
  expect(inTwoWays(typed, 'TND')).toEqual(parts)
  // With two decimals it is no price at all, and the field says so.
  for (const currency of ['EUR', 'GBP']) expect(inTwoWays(typed, currency)).toBeNull()
})

test('writes a price into its field with the sign of the language, so that it is read as the same price again', () => {
  const inField = (locale: Language, amount: number, currency: string) =>
    typedPrice(createFormatter({ locale }), { amount, currency })
  expect(inField('en', 5990, 'EUR')).toBe('59.90')
  expect(inField('fr', 5990, 'EUR')).toBe('59,90')
  expect(inField('ar', 19990, 'TND')).toBe('19.990')

  for (const locale of ['ar', 'fr', 'en'] as const) {
    for (const currency of ['EUR', 'GBP', 'TND', 'JPY']) {
      for (const amount of [0, 5, 115, 123_456_789, 2 ** 31 - 1]) {
        expect(priceFrom(inField(locale, amount, currency), currency)).toEqual({ amount, currency })
      }
    }
  }
})
