import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createFormatter } from 'next-intl'

import { priceText } from '../src/lib/price.ts'

// Arabic puts an invisible sign for the direction in front, and French a space that does not break. Neither is the matter here.
const text = (language, amount, currency) =>
  priceText(createFormatter({ locale: language }), { amount, currency })
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s/g, ' ')

test('a price has the decimals of its currency: two for the euro, three for the Tunisian dinar', () => {
  assert.equal(text('en', 1999, 'EUR'), '€19.99')
  assert.equal(text('fr', 1999, 'EUR'), '19,99 €')
  assert.equal(text('ar', 1999, 'EUR'), '19.99 €')
  assert.equal(text('en', 19990, 'TND'), 'TND 19.990')
  assert.equal(text('fr', 19990, 'TND'), '19,990 TND')
  assert.equal(text('ar', 19990, 'TND'), '19.990 د.ت.')
})

test('a whole price keeps its decimals, and a currency without any has none', () => {
  assert.equal(text('en', 5900, 'EUR'), '€59.00')
  assert.equal(text('en', 5900, 'JPY'), '¥5,900')
})
