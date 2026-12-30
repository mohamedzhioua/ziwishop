/**
 * The countries that the shop sells in, each with the currency of its prices (decision 0032), and with its tax rate in
 * percent. The prices include that tax. A rate of 0 is allowed. The accountant has not confirmed these three yet (plan 03).
 */
export const COUNTRIES = {
  tn: { currency: 'TND', taxRate: 19 },
  fr: { currency: 'EUR', taxRate: 20 },
  gb: { currency: 'GBP', taxRate: 20 },
} as const
export type Country = keyof typeof COUNTRIES
