import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

import { countries, places, type Country } from '@/i18n/routing'
import { readAddresses } from '@/lib/api'

/** The list of pages for search engines at `/sitemap.xml`. Without the API it is an error, not an empty list. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // First, so that the list is made when it is asked for: the build stops here and never asks the API.
  const asked = await headers()
  // The address that was asked for, as nginx hands it on.
  const host = asked.get('x-forwarded-host') ?? asked.get('host')
  const origin = `${asked.get('x-forwarded-proto') ?? 'http'}://${host}`

  /** One page in each language of the countries that have it. Each of its entries names all of them. */
  const everywhere = (path: string, sold: Country[], languages: Record<string, string> = {}) => {
    const urls = places
      .filter(({ country }) => sold.includes(country))
      .map(({ locale, home }) => [locale, new URL(`${home}${path}`, origin).href] as const)
    const alternates = { languages: { ...Object.fromEntries(urls), ...languages } }
    return urls.map(([, url]) => ({ url, alternates }))
  }

  const soldIn = new Map<string, Country[]>()
  for (const country of Object.keys(countries) as Country[]) {
    for (const address of await readAddresses(country)) soldIn.set(address, [...(soldIn.get(address) ?? []), country])
  }

  // "/" asks for the country, so it is the page for everybody whom no other one fits.
  const start = `${origin}/`
  const homes = everywhere('', Object.keys(countries) as Country[], { 'x-default': start })
  return [
    { url: start, alternates: homes[0]!.alternates },
    ...homes,
    ...[...soldIn].flatMap(([address, sold]) => everywhere(`/products/${address}`, sold)),
  ]
}
