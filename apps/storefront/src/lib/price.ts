import type { Money } from '@ziwishop/api-client'
import type { createFormatter } from 'next-intl'

/** The unseen mark U+200E. In Arabic the pound is "UK£": without a mark behind it, its sign would fall before the letters. */
const keepsSign = '\u200e'

/**
 * An amount in whole dinars, euros or pounds, as schema.org wants it: 177000 millimes are 177. The currency says how many of the
 * smallest coin make one. Only for showing: nothing is worked out with it.
 */
export function priceForSearch({ amount, currency }: Money): number {
  const { maximumFractionDigits = 2 } = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
  return amount / 10 ** maximumFractionDigits
}

/** The only place that turns an amount in the smallest coin into text. */
export function priceText(format: ReturnType<typeof createFormatter>, money: Money): string {
  // All three languages show the digits 0 to 9 (docs/conventions/languages.md). The short sign: French would write "£GB".
  const written = {
    style: 'currency',
    currency: money.currency,
    numberingSystem: 'latn',
    currencyDisplay: 'narrowSymbol',
  } as const
  return format.number(priceForSearch(money), written) + keepsSign
}
