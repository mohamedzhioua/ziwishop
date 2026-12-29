import type { Money } from '@ziwishop/api-client'
import type { createFormatter } from 'use-intl/core'

// The only place that turns an amount in the smallest coin into text, and text into such an amount.

type Format = ReturnType<typeof createFormatter>

/** The currency says how many decimals it has: two for the euro, three for the Tunisian dinar. */
const decimalsOf = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2

/** The unseen mark U+200E. In Arabic the pound is "UK£": without a mark behind it, its sign would fall before the letters. */
const keepsSign = '\u200e'

/** A price to read. All three languages show the digits 0 to 9 (docs/conventions/languages.md). */
export const priceText = (format: Format, { amount, currency }: Money): string =>
  format.number(amount / 10 ** decimalsOf(currency), { style: 'currency', currency, numberingSystem: 'latn' }) +
  keepsSign

/** A price in the field where it can be changed: the number alone, without a sign for thousands. */
export function typedPrice(format: Format, { amount, currency }: Money): string {
  const decimals = decimalsOf(currency)
  return format.number(amount / 10 ** decimals, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
    numberingSystem: 'latn',
  })
}

/** Some phones that are set to Arabic give only the digits from ٠ to ٩, and ٫ in front of the decimals. */
export const withPlainDigits = (typed: string) =>
  typed.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x660)).replace('\u066b', '.')

/**
 * The price that somebody typed: digits, then a comma or a point and not more digits than the currency has decimals.
 * Null for any other text. Its digits are put side by side, never multiplied, so nothing is rounded, and one decimal too many
 * is never taken for thousands.
 */
export function priceFrom(typed: string, currency: string): Money | null {
  const decimals = decimalsOf(currency)
  const [, whole, behind = ''] = /^(\d+)(?:[.,](\d+))?$/.exec(withPlainDigits(typed.trim())) ?? []
  if (!whole || behind.length > decimals) return null
  return { amount: Number(whole + behind.padEnd(decimals, '0')), currency }
}

/**
 * The parts of a price that can be meant in two ways: "1,250" is 1 dinar and 250 millimes here, and to many people it is
 * `whole`, 1250 dinars. Null for every other text. Of our currencies only the dinar has three decimals: in one with two, such a
 * text is no price.
 */
export function inTwoWays(typed: string, currency: string) {
  const [, dinars, millimes] = /^(\d{1,3})[.,](\d{3})$/.exec(withPlainDigits(typed.trim())) ?? []
  if (!dinars || !millimes || decimalsOf(currency) !== 3) return null
  return { dinars: Number(dinars), millimes: Number(millimes), whole: Number(dinars + millimes) }
}
