import type { Language } from '../../languages.js'

// Where a piece was made can be any country. Those that the shop sells in are another list: `src/countries.ts`.

// Names in the same data that stand for no country: a union, a currency area, an ocean, and codes for tests.
const NO_COUNTRY = new Set(['EU', 'EZ', 'QO', 'UN', 'XA', 'XB', 'ZZ'])

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

/** Node says how a country is called, not which ones there are: every pair of letters that has a name and is still used. */
function allCountries(): string[] {
  const names = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' })
  // A code of the past, such as YU, becomes the one of today.
  const isOfToday = (code: string) => Intl.getCanonicalLocales(`und-${code}`)[0] === `und-${code}`
  return LETTERS.flatMap((first) => LETTERS.map((second) => first + second)).filter(
    (code) => names.of(code) !== undefined && isOfToday(code) && !NO_COUNTRY.has(code),
  )
}

/** The two letters of each country (ISO 3166-1), and of the few places that the same data names beside them. */
export const originCodes = allCountries()

const countryNames = {
  ar: new Intl.DisplayNames('ar', { type: 'region' }),
  fr: new Intl.DisplayNames('fr', { type: 'region' }),
  en: new Intl.DisplayNames('en', { type: 'region' }),
} satisfies Record<Language, Intl.DisplayNames>

/** Only the server says it: a browser has other words for some of them, and Edge has none for four. */
export const originName = (code: string, language: Language): string => countryNames[language].of(code)!
