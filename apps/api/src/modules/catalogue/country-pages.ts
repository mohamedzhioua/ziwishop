import { PAGE_SIZE } from '../../check-values.js'
import { COUNTRIES, type Country } from '../../countries.js'
import type { CountryList } from './answers.js'

/** The countries in which a list shows something, each with its pages. `totals` has its products in each country, in order. */
export const pagesWith = (totals: number[]): CountryList[] =>
  (Object.keys(COUNTRIES) as Country[])
    .map((country, at) => ({ country, pages: Math.ceil(totals[at]! / PAGE_SIZE) }))
    .filter(({ pages }) => pages > 0)
