import createMiddleware from 'next-intl/middleware'

import { routing } from './i18n/routing'

/** Sends an address without a language to the reader's own one, and names all three to search engines. */
export default createMiddleware(routing)

export const config = {
  // Pages only: not the files of Next.js, and not an address with a dot, such as a picture.
  matcher: '/((?!_next|.*\\..*).*)',
}
