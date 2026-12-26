import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

import { routing } from '@/i18n/routing'
import { readAddresses } from '@/lib/api'

/** The list of pages for search engines at `/sitemap.xml`. Without the API it is an error, not an empty list. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // First, so that the list is made when it is asked for: the build stops here and never asks the API.
  const asked = await headers()
  // The address that was asked for, as nginx hands it on. The links of every page to its other languages do the same.
  const host = asked.get('x-forwarded-host') ?? asked.get('host')
  const origin = `${asked.get('x-forwarded-proto') ?? 'http'}://${host}`

  const paths = ['', ...(await readAddresses()).map((address) => `/products/${address}`)]
  return paths.flatMap((path) =>
    routing.locales.map((language) => ({ url: new URL(`/${language}${path}`, origin).href })),
  )
}
