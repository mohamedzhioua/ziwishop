import {
  createClient,
  shopAddressesList,
  shopCategoriesOne,
  shopCollectionsOne,
  shopFrameOne,
  shopNewList,
  shopProductsOne,
} from '@ziwishop/api-client'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { placeOf, type Locale } from '@/i18n/routing'
import { getShop } from '@/i18n/shop'

import { lastPage } from './list-pages'
import { apiUrl } from './settings'

/** The one connection to the API. */
const client = createClient({
  baseUrl: apiUrl,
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
  const { data, error, response } = await shopProductsOne({
    client,
    path: { shop: await getShop(), address },
    query: { country, language },
  })
  // 414: longer than the address of any product.
  if (response?.status === 404 || response?.status === 414) notFound()
  if (!data) throw new Error('The API gave no product.', { cause: error })
  return data
})

/** The product in the colour that has this address. Leads to the page "not found" when there is none. */
export const readProduct = (address: string, locale: Locale) => askProduct(readable(address), locale)

const askCategory = cache(async (address: string, page: number, locale: Locale) => {
  const { country, language } = placeOf(locale)
  const path = { shop: await getShop(), address }
  const query = { country, language, page }
  const { data, error, response } = await shopCategoriesOne({ client, path, query })
  if (response?.status === 404 || response?.status === 414) notFound()
  if (!data) throw new Error('The API gave no category.', { cause: error })
  if (page > lastPage(data)) notFound()
  return data
})

/** The category at this address, with one page of its products. "Not found" when there is none, or no such page. */
export const readCategory = (address: string, page: number, locale: Locale) =>
  askCategory(readable(address), page, locale)

const askCollection = cache(async (address: string, page: number, locale: Locale) => {
  const { country, language } = placeOf(locale)
  const path = { shop: await getShop(), address }
  const query = { country, language, page }
  const { data, error, response } = await shopCollectionsOne({ client, path, query })
  if (response?.status === 404 || response?.status === 414) notFound()
  if (!data) throw new Error('The API gave no collection.', { cause: error })
  if (page > lastPage(data)) notFound()
  return data
})

/** The collection at this address, with one page of its products. "Not found" as for a category. */
export const readCollection = (address: string, page: number, locale: Locale) =>
  askCollection(readable(address), page, locale)

/** One page of what is new in this country. "Not found" when there is no such page. */
export const readNew = cache(async (page: number, locale: Locale) => {
  const { country, language } = placeOf(locale)
  const path = { shop: await getShop() }
  const { data, error } = await shopNewList({ client, path, query: { country, language, page } })
  if (!data) throw new Error('The API gave no list of what is new.', { cause: error })
  if (page > lastPage(data)) notFound()
  return data
})

/**
 * What the API says of the frame around every page: the bar and the menu. The frame and the home page both ask, and `cache`
 * makes one question of it.
 */
export const readFrame = cache(async (locale: Locale) => {
  const { country, language } = placeOf(locale)
  const { data, error } = await shopFrameOne({
    client,
    path: { shop: await getShop() },
    query: { country, language },
  })
  // An answer without a body comes as `{}`.
  if (!data?.menu) throw new Error('The API gave no frame.', { cause: error })
  return data
})

/**
 * The addresses of all colours, categories and collections of a shop, and the pages of New, with the countries that show them.
 * All languages have the same. The file that asks is told its shop by `proxy.ts`.
 */
export async function readAddresses(shop: string) {
  const { data, error } = await shopAddressesList({ client, path: { shop } })
  if (!data) throw new Error('The API gave no list of addresses.', { cause: error })
  return data
}
