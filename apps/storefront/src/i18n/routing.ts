import type { ShopProductsOneData } from '@ziwishop/api-client'
import { defineRouting } from 'next-intl/routing'

// Both come from the contract of the API: a country that only one side has fails the type check.
export type Country = ShopProductsOneData['query']['country']
export type Language = ShopProductsOneData['query']['language']
/** A language in a country, as browsers and search engines write it: `ar-TN`. */
export type Locale = `${Language}-${Uppercase<Country>}`

/** The languages of each country, its own first. */
export const countries = {
  tn: ['ar', 'fr', 'en'],
  fr: ['fr', 'ar', 'en'],
  gb: ['en', 'ar', 'fr'],
} as const satisfies Record<Country, readonly Language[]>

/** Every country in each of its languages, in the order of the list where a shop asks for it, and in the footer. */
export const places = (Object.keys(countries) as Country[]).flatMap((country) =>
  countries[country].map((language) => ({
    country,
    language,
    locale: `${language}-${country.toUpperCase()}` as Locale,
    /** What stands behind the shop in an address. A link comes from `getPathname`. */
    prefix: `/${country}/${language}` as const,
  })),
)
export const placeOf = (locale: Locale) => places.find((place) => place.locale === locale)!

export const routing = defineRouting({
  locales: places.map(({ locale }) => locale),
  // next-intl wants one, and nothing leads to it: `proxy.ts` never lets it look for a country.
  defaultLocale: 'en-GB',
  // Behind the shop each address has the country and the language (docs/adr/0032, 0037).
  localePrefix: { mode: 'always', prefixes: Object.fromEntries(places.map(({ locale, prefix }) => [locale, prefix])) },
  // Nothing is guessed from the browser, and no visit sets a cookie.
  localeDetection: false,
  localeCookie: false,
  // `sitemap.ts` names the other countries of a page: it knows which of them sell the product.
  alternateLinks: false,
  // Every page of a country. A link to an address that is not in this list fails the type check.
  pathnames: {
    '/': '/',
    '/bag': '/bag',
    '/categories/[address]/[[...page]]': '/categories/[address]/[[...page]]',
    '/checkout': '/checkout',
    '/collections/[address]/[[...page]]': '/collections/[address]/[[...page]]',
    '/new/[[...page]]': '/new/[[...page]]',
    '/order': '/order',
    '/products/[address]': '/products/[address]',
  },
})

/** What each language calls itself, and which way it is read. */
export const languages: Record<Language, { name: string; dir: 'ltr' | 'rtl' }> = {
  ar: { name: 'العربية', dir: 'rtl' },
  fr: { name: 'Français', dir: 'ltr' },
  en: { name: 'English', dir: 'ltr' },
}

/** A country and a language as they call themselves: `Tunisie · Français`. The server says it once for every browser. */
export function nameOf({ country, language }: (typeof places)[number]) {
  const countryNames = new Intl.DisplayNames(language, { type: 'region' })
  return `${countryNames.of(country.toUpperCase())} · ${languages[language].name}`
}
