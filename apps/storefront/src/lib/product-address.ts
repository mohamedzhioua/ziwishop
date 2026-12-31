import { getPathname } from '@/i18n/navigation'
import type { Locale } from '@/i18n/routing'

import { wholeAddress } from './shop-address'

/**
 * The whole address of a colour in this country and language. With the code of a size it opens with that one chosen
 * (`size-choice.tsx`). The page stays one and the same, so it is kept once for all sizes.
 */
export function productAddress(locale: Locale, address: string, size?: string): string {
  const page = wholeAddress(getPathname({ locale, href: { pathname: '/products/[address]', params: { address } } }))
  return size === undefined ? page : `${page}?${new URLSearchParams({ size })}`
}
