import { getPathname, type Page } from '@/i18n/navigation'

import { shopUrl } from './settings'

/**
 * A page, or a file such as a picture, as a whole address. This is the one place that puts the domain in front. A page that is
 * kept takes `SHOP_URL`: the question of a visitor would put the address that the first one asked for into the page of everybody.
 * The lists for search engines are never kept, and hand over the one that was asked for.
 */
export const wholeAddress = (page: Page | string, origin = shopUrl): string =>
  new URL(typeof page === 'string' ? page : getPathname(page), origin).href
