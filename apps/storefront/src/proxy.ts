import { hasLocale } from 'next-intl'
import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'

import { countries, placeOf, routing, type Country } from './i18n/routing'
import { apiUrl } from './lib/api-url'

const showPage = createMiddleware(routing)

/** True for an address that was cut off in the middle of a letter, as happens to a long Arabic one in a chat. */
function isCutOff(pathname: string) {
  try {
    decodeURI(pathname)
    return false
  } catch {
    return true
  }
}

/**
 * No page of another address may show one of ours in a frame: it could lay something over the button that orders. That holds for
 * every page and not for the checkout alone, because a click inside a frame leads there without a new answer.
 */
export default function proxy(request: NextRequest) {
  const answer = lead(request)
  answer.headers.set('Content-Security-Policy', "frame-ancestors 'none'")
  return answer
}

/** Leads every address to its page. It begins with a country and one of its languages; only "/" has neither. */
function lead(request: NextRequest) {
  const address = request.nextUrl.clone()
  // What the browser of a buyer asks the API itself, such as a picture. On the server nginx passes it on, here nobody else does.
  if (address.pathname.startsWith('/api/shop/')) {
    return NextResponse.rewrite(new URL(address.pathname + address.search, apiUrl))
  }
  if (isCutOff(address.pathname)) {
    // Next.js answers such an address with an error. Written so that it can be read, it leads to the page "not found".
    address.pathname = address.pathname.replaceAll('%', '%25')
    return NextResponse.redirect(address)
  }
  if (address.pathname === '/') return request.method === 'POST' ? keepChoice(request) : start(request)

  const [, first = '', second = '', ...rest] = address.pathname.split('/')
  const country = first.toLowerCase()
  // Without a country, an address with a dot counts as a file, and Next.js says itself whether there is one.
  if (!isCountry(country) && address.pathname.includes('.')) return NextResponse.next()
  if (!isCountry(country)) return NextResponse.rewrite(new URL('/_not-found', request.url))

  const known: readonly string[] = countries[country]
  if (known.includes(second.toLowerCase())) return showPage(request)
  address.pathname = ['', country, known[0], ...(second ? [second, ...rest] : [])].join('/')
  return NextResponse.redirect(address)
}

const isCountry = (word: string): word is Country => Object.hasOwn(countries, word)

/** "/" is the page that asks for the country. Whoever chose one before is led there. */
function start(request: NextRequest) {
  const chosen = request.cookies.get('country')?.value
  if (!hasLocale(routing.locales, chosen)) return NextResponse.next()

  const address = request.nextUrl.clone()
  address.pathname = placeOf(chosen).home
  return NextResponse.redirect(address)
}

/**
 * A click in the list of countries sends its choice here (`country-list.tsx`), and nothing else sets this cookie. The
 * server writes it: Safari deletes one that a script wrote after seven days without a visit, and no script has to read it.
 */
function keepChoice(request: NextRequest) {
  const chosen = request.nextUrl.searchParams.get('country')
  const isOurs = request.headers.get('sec-fetch-site') === 'same-origin'
  if (!isOurs || !hasLocale(routing.locales, chosen)) return new NextResponse(null, { status: 400 })

  const answer = new NextResponse(null, { status: 204 })
  answer.cookies.set('country', chosen, {
    maxAge: 365 * 24 * 60 * 60,
    sameSite: 'lax',
    httpOnly: true,
    secure: request.nextUrl.protocol === 'https:',
  })
  return answer
}

export const config = {
  matcher: [
    // Pages only: not the files of Next.js, and not an address with a dot, such as a picture.
    '/((?!_next|.*\\..*).*)',
    // No file stands under a country, so there an address with a dot is one of a page too. Next.js reads this before it
    // runs anything, so the countries are written out here.
    '/(tn|fr|gb)/:path*',
    // The routes of the API for buyers. A picture has a dot. Nothing of `/api/admin/` ever comes through here.
    '/api/shop/:path*',
    // Any other address that can be cut off in the middle of a letter, also one with a dot.
    '/((?!_next).*%.*)',
  ],
}
