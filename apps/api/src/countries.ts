/** Every way to pay that some country has. Cash is paid when the parcel comes. */
export const WAYS_TO_PAY = ['cash'] as const
export type WayToPay = (typeof WAYS_TO_PAY)[number]

/**
 * The countries that the shop sells in, each with the currency of its prices (decision 0032), with its tax rate in percent,
 * and with its ways to pay. The prices include that tax. A rate of 0 is allowed. The accountant has not confirmed these three
 * yet (plan 03). Cards for France and the United Kingdom come with plan 04: until then these two have no checkout.
 */
export const COUNTRIES = {
  tn: { currency: 'TND', taxRate: 19, waysToPay: ['cash'] },
  fr: { currency: 'EUR', taxRate: 20, waysToPay: [] },
  gb: { currency: 'GBP', taxRate: 20, waysToPay: [] },
} as const
export type Country = keyof typeof COUNTRIES
