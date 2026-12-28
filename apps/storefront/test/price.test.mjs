import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createFormatter } from 'next-intl'

import { priceText } from '../src/lib/price.ts'

// Arabic puts an invisible sign for the direction in front, and French a space that does not break. Neither is the matter here.
const text = (locale, amount, currency) =>
  priceText(createFormatter({ locale }), { amount, currency })
    .replaceAll(/[\u200e\u200f]/g, '')
    .replaceAll(/\s/g, ' ')

test('a price has the decimals of its currency, two or for the dinar three, and is written as in its country', () => {
  for (const [locale, amount, currency, expected] of [
    // A dinar has 1,000 millimes: 59 dinars are 59000 of the smallest coin.
    ['ar-TN', 59000, 'TND', '59,000 د.ت.'],
    ['fr-TN', 59000, 'TND', '59,000 DT'],
    ['en-TN', 59000, 'TND', 'TND 59.000'],
    ['ar-FR', 5990, 'EUR', '59.90 €'],
    ['fr-FR', 5990, 'EUR', '59,90 €'],
    ['en-FR', 5990, 'EUR', '€59.90'],
    ['ar-GB', 5990, 'GBP', '59.90 UK£'],
    ['fr-GB', 5990, 'GBP', '59,90 £'],
    ['en-GB', 5990, 'GBP', '£59.90'],
  ]) {
    assert.equal(text(locale, amount, currency), expected, locale)
  }
})

test('in Arabic the sign of the pound stays beside its letters: an unseen mark stands behind it', () => {
  assert.match(priceText(createFormatter({ locale: 'ar-GB' }), { amount: 5200, currency: 'GBP' }), /UK£\u200e$/)
})

test('the smallest coin and a large price are right too, and Arabic has the digits 0 to 9', () => {
  assert.equal(text('fr-TN', 1, 'TND'), '0,001 DT')
  assert.equal(text('ar-TN', 1234500, 'TND'), '1.234,500 د.ت.')
  assert.equal(text('ar-FR', 123450, 'EUR'), '1,234.50 €')
  assert.equal(text('en-GB', 123450, 'GBP'), '£1,234.50')
})

test('a currency without decimals has none', () => {
  assert.equal(text('en-GB', 5900, 'JPY'), '¥5,900')
})
