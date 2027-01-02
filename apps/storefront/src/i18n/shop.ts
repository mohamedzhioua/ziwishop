import { headers } from 'next/headers'
import * as rootParams from 'next/root-params'

/**
 * The shop of this page, on the server: the first word of its address. A page that is kept reads nothing else. Only "not found"
 * has no part for it (`global-not-found.tsx`). That one is never kept, and there `proxy.ts` hands the word over.
 */
export async function getShop(): Promise<string> {
  const shop = (await rootParams.shop()) ?? (await headers()).get('x-shop')
  if (!shop) throw new Error('This page belongs to no shop.')
  return shop
}
