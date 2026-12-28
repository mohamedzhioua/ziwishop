import { createClient, shopProductsList, shopProductsOne } from '@ziwishop/api-client'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { countries, placeOf, type Country, type Locale } from '@/i18n/routing'

/** The one connection to the API. The address is read when the server starts, not at the build. */
const client = createClient({
  baseUrl: process.env.API_URL || 'http://127.0.0.1:3001',
  parseAs: 'json',
  // For questions only: a method and a body are not handed on.
  // A buyer does not wait longer than this for one answer. The limit stands on the address and not on the `Request` of the
  // client: Node.js forgets a limit that hangs on a copy of a request.
  fetch: (request) => {
    const { url, headers } = request as Request
    return fetch(url, { headers, signal: AbortSignal.timeout(3_000) })
  },
})

/** Next.js hands over an address as the browser wrote it, and one that was cut off in a letter cannot be read. */
function readable(address: string) {
  try {
    return decodeURIComponent(address)
  } catch {
    return address
  }
}

// The page and its title both ask. React's `cache` makes one question of it.
const askProduct = cache(async (address: string, locale: Locale) => {
  const { country, language } = placeOf(locale)
  const { data, error, response } = await shopProductsOne({ client, path: { address }, query: { country, language } })
  // 414: longer than the address of any product.
  if (response?.status === 404 || response?.status === 414) notFound()
  if (!data) throw new Error('The API gave no product.', { cause: error })
  return data
})

/** The product in the colour that has this address. Leads to the page "not found" when there is none. */
export const readProduct = (address: string, locale: Locale) => askProduct(readable(address), locale)

/** The address of every colour that a country's shop has. It is the same in all languages. */
export async function readAddresses(country: Country): Promise<string[]> {
  const addresses: string[] = []
  for (let page = 1, last = 1; page <= last; page += 1) {
    const query = { country, language: countries[country][0], page, size: 100 }
    const { data, error } = await shopProductsList({ client, query })
    if (!data) throw new Error('The API gave no list of products.', { cause: error })
    addresses.push(...data.products.flatMap(({ colours }) => colours.map(({ address }) => address)))
    last = Math.ceil(data.total / data.size)
  }
  // Between two pages somebody may have added a product, and the last colour of one page is then the first of the next.
  return [...new Set(addresses)]
}
