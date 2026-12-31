/** Every way to pay that some country has. Cash is paid when the parcel comes. */
export const WAYS_TO_PAY = ['cash'] as const
export type WayToPay = (typeof WAYS_TO_PAY)[number]

/** What an address may need, beside what every one has: an e-mail address, a name, a first line and a town. */
export const ADDRESS_NEEDS = ['phone', 'postcode'] as const
export type AddressNeed = (typeof ADDRESS_NEEDS)[number]

/**
 * The countries that the shop sells in, each with the currency of its prices (decision 0032), with its tax rate in
 * percent, with its ways to pay, and with what an address there needs: a call confirms an order in Tunisia, a postcode
 * finds a house in the other two. The prices include that tax. A rate of 0 is allowed. The accountant has not confirmed
 * these three yet (plan 03). A day begins at midnight in `timeZone`, for the numbers on Home. Cards for France and the
 * United Kingdom come with plan 04: until then these two have no checkout.
 */
export const COUNTRIES = {
  tn: { currency: 'TND', taxRate: 19, waysToPay: ['cash'], addressNeeds: ['phone'], timeZone: 'Africa/Tunis' },
  fr: { currency: 'EUR', taxRate: 20, waysToPay: [], addressNeeds: ['postcode'], timeZone: 'Europe/Paris' },
  gb: { currency: 'GBP', taxRate: 20, waysToPay: [], addressNeeds: ['postcode'], timeZone: 'Europe/London' },
} as const
export type Country = keyof typeof COUNTRIES
