import { NextResponse, type NextRequest } from 'next/server'
import createMiddleware from 'next-intl/middleware'

import { routing } from './i18n/routing'

const chooseLanguage = createMiddleware(routing)

/** True for an address that was cut off in the middle of a letter, as happens to a long Arabic one in a chat. */
function isCutOff(pathname: string) {
  try {
    decodeURI(pathname)
    return false
  } catch {
    return true
  }
}

/** Sends an address without a language to the reader's own one, and names all three to search engines. */
export default function proxy(request: NextRequest) {
  const address = request.nextUrl.clone()
  if (!isCutOff(address.pathname)) return chooseLanguage(request)

  // Next.js answers such an address with an error. Written so that it can be read, it leads to the page "not found".
  address.pathname = address.pathname.replaceAll('%', '%25')
  return NextResponse.redirect(address)
}

export const config = {
  matcher: [
    // Pages only: not the files of Next.js, and not an address with a dot, such as a picture.
    '/((?!_next|.*\\..*).*)',
    // No file stands under a language, so there an address with a dot is one of a page too. Next.js reads this before it
    // runs anything, so the three languages are written out here.
    '/(ar|fr|en)/:path*',
  ],
}
