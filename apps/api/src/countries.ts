/** The countries that the shop sells in, each with the currency of its prices (decision 0032). */
export const COUNTRIES = {
  tn: { currency: 'TND' },
  fr: { currency: 'EUR' },
  gb: { currency: 'GBP' },
} as const
export type Country = keyof typeof COUNTRIES
