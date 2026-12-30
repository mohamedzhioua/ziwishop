import type { MetadataRoute } from 'next'
import { hasLocale } from 'next-intl'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { countries, places, routing, type Country } from '@/i18n/routing'
import { readAddresses } from '@/lib/api'
import { askedOrigin } from '@/lib/origin'

// Made when it is asked for: the build has no API.
export const dynamic = 'force-dynamic'

/** The pages of a list, each with the countries that have it: there are more where the list shows more. */
const pagesOf = (path: string, lists: { country: Country; pages: number }[]) =>
  Array.from({ length: Math.max(0, ...lists.map(({ pages }) => pages)) }, (_, at) => ({
    path: at === 0 ? path : `${path}/${at + 1}`,
    sold: lists.filter(({ pages }) => pages > at).map(({ country }) => country),
  }))

/**
 * The pages of one country in one language, for search engines, at `/tn/fr/sitemap.xml`. All nine in one file would soon be
 * too long for Google. Without the API it is an error, not an empty list.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Next.js does not tell this file its address. `proxy.ts` hands over what it read there, for every address of a country.
  const locale = (await headers()).get('x-next-intl-locale')
  if (!hasLocale(routing.locales, locale)) notFound()
  const [origin, { colours, newPages, categories, collections }] = await Promise.all([askedOrigin(), readAddresses()])

  const pages: { path: string; sold: Country[] }[] = [
    { path: '', sold: Object.keys(countries) as Country[] },
    ...colours.map(({ address, countries: sold }) => ({ path: `/products/${address}`, sold })),
    ...pagesOf('/new', newPages),
    ...categories.flatMap(({ address, lists }) => pagesOf(`/categories/${address}`, lists)),
    ...collections.flatMap(({ address, lists }) => pagesOf(`/collections/${address}`, lists)),
  ]
  // "/" asks for the country, so it is the page for everybody whom no other one fits.
  const start = `${origin}/`
  const list = pages.flatMap(({ path, sold }) => {
    const urls = places
      .filter(({ country }) => sold.includes(country))
      .map(({ locale, home }) => [locale, new URL(`${home}${path}`, origin).href] as const)
    const url = urls.find(([one]) => one === locale)?.[1]
    // Each page names itself in every country and language that has it.
    const languages = { ...Object.fromEntries(urls), ...(path === '' && { 'x-default': start }) }
    return url ? [{ url, alternates: { languages } }] : []
  })
  return locale === places[0]!.locale ? [{ ...list[0]!, url: start }, ...list] : list
}
