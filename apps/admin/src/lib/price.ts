import type { Money } from '@ziwishop/api-client'
import type { createFormatter } from 'use-intl/core'

/** The only place that turns an amount in the smallest coin into text. The currency says how many decimals it has. */
export function priceText(format: ReturnType<typeof createFormatter>, { amount, currency }: Money): string {
  const style = { style: 'currency', currency } as const
  const decimals = new Intl.NumberFormat('en', style).resolvedOptions().maximumFractionDigits ?? 2
  // All three languages show the digits 0 to 9 (docs/conventions/languages.md).
  return format.number(amount / 10 ** decimals, { ...style, numberingSystem: 'latn' })
}
