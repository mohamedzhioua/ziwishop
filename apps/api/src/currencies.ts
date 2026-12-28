import { COUNTRIES, type Country } from './countries.js'

export type Currency = (typeof COUNTRIES)[Country]['currency']

/** The currencies of those countries, each once. A variant has a price in each of them, and they stand in this order. */
export const CURRENCIES = [...new Set(Object.values(COUNTRIES).map(({ currency }) => currency))]
