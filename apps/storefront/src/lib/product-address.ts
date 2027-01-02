import type { Here } from '@/i18n/here'

import { wholeAddress } from './shop-address'

/**
 * The whole address of a colour in this shop, country and language. With the code of a size it opens with that one chosen
 * (`size-choice.tsx`). The page stays one and the same, so it is kept once for all sizes.
 */
export function productAddress(here: Here, address: string, size?: string): string {
  const page = wholeAddress({ ...here, href: { pathname: '/products/[address]', params: { address } } })
  return size === undefined ? page : `${page}?${new URLSearchParams({ size })}`
}
