'use client'

import { useLocale } from 'next-intl'
import { createContext, use, useMemo, type ReactNode } from 'react'

import type { Locale } from './routing'

/** Where a page stands: its shop, and its country and language. Each question of the browser to the API needs both. */
export interface Here {
  shop: string
  locale: Locale
}

const Shop = createContext<string | null>(null)

/** The frame puts it around every page of a country, so that the parts in the browser know their shop. */
export const ShopProvider = ({ shop, children }: { shop: string; children: ReactNode }) => (
  <Shop value={shop}>{children}</Shop>
)

/** There is no shop "by default": a part that stands in none ends with an error. */
export function useHere(): Here {
  const shop = use(Shop)
  if (shop === null) throw new Error('This part stands in no shop. Put it inside `ShopProvider`.')
  const locale = useLocale()
  return useMemo(() => ({ shop, locale }), [shop, locale])
}
