import { createFormatter } from 'use-intl/core'
import { expect, test } from 'vitest'
import type { Language } from '../app/languages'
import { priceText } from './price'

// Arabic puts an invisible sign for the direction in front, and French a space that does not break. Neither is the matter here.
const text = (locale: Language, amount: number, currency: string) =>
  priceText(createFormatter({ locale }), { amount, currency })
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s/g, ' ')

test('a price has the decimals of its currency: two for the euro, three for the Tunisian dinar', () => {
  expect(text('en', 1999, 'EUR')).toBe('€19.99')
  expect(text('fr', 1999, 'EUR')).toBe('19,99 €')
  expect(text('ar', 1999, 'EUR')).toBe('19.99 €')
  expect(text('en', 19990, 'TND')).toBe('TND 19.990')
  expect(text('fr', 19990, 'TND')).toBe('19,990 TND')
  expect(text('ar', 19990, 'TND')).toBe('19.990 د.ت.')
})
