import { hasLocale } from 'next-intl'
import { NextResponse, type NextRequest } from 'next/server'

import { countries, placeOf, routing, type Country } from './i18n/routing'
import { apiUrl, firstShop, SHOP_ADDRESS } from './lib/settings'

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
export default async function proxy(request: NextRequest) {
  const answer = await lead(request)
  answer.headers.set('Content-Security-Policy', "frame-ancestors 'none'")
  return answer
}

/** Leads every address to its page. It begins with the shop, then a country and one of its languages. */
async function lead(request: NextRequest) {
  const address = request.nextUrl.clone()
  const redirectTo = (...words: string[]) => {
    address.pathname = `/${words.join('/')}`
    return NextResponse.redirect(address)
  }

  // What the browser of a buyer asks the API itself, such as a picture. On the server nginx passes it on, here nobody else does.
  if (address.pathname.startsWith('/api/shop/')) {
    return NextResponse.rewrite(new URL(address.pathname + address.search, apiUrl))
  }
  if (isCutOff(address.pathname)) {
    // Next.js answers such an address with an error. Written so that it can be read, it leads to the page "not found".
    address.pathname = address.pathname.replaceAll('%', '%25')
    return NextResponse.redirect(address)
  }
  if (address.pathname === '/' && firstShop) return redirectTo(firstShop)

  const [first = '', second = '', third = '', ...rest] = address.pathname.slice(1).split('/')
  // A file such as `/favicon.ico`. No address of a shop has a dot.
  if (!second && first.includes('.')) return NextResponse.next(handOver(request))
  const [shop, country, language] = [first.toLowerCase(), second.toLowerCase(), third.toLowerCase()]
  if (!(await isThere(shop))) return notFound(request)
  if (!second) {
    if (first !== shop) return redirectTo(shop)
    return request.method === 'POST' ? keepChoice(request, shop) : start(request, shop)
  }
  if (second === 'sitemap.xml' && !third) return first === shop ? NextResponse.next() : redirectTo(shop, second)
  if (!isCountry(country)) return notFound(request, shop)

  // Each page has one address, in small letters. So it is kept once.
  const spoken: readonly string[] = countries[country]
  if (!spoken.includes(language)) return redirectTo(shop, country, spoken[0]!, ...(third ? [third, ...rest] : []))
  if (first !== shop || second !== country || third !== language) return redirectTo(shop, country, language, ...rest)

  const locale = `${language}-${country.toUpperCase()}`
  address.pathname = ['', shop, locale, ...rest].join('/')
  return NextResponse.rewrite(address, handOver(request, shop, locale))
}

const isCountry = (word: string): word is Country => Object.hasOwn(countries, word)

/**
 * What the address says, for the two that Next.js does not tell it: "not found" and the lists for search engines. What is not in
 * the address is taken out, so that no visitor can say it instead.
 */
function handOver(request: NextRequest, shop?: string, locale?: string) {
  const headers = new Headers(request.headers)
  for (const [name, value] of Object.entries({ 'x-shop': shop, 'x-next-intl-locale': locale })) {
    if (value) headers.set(name, value)
    else headers.delete(name)
  }
  return { request: { headers } }
}

/** For an address that belongs to no shop, or to no country of one. That page names the countries of `shop`. */
const notFound = (request: NextRequest, shop?: string) =>
  NextResponse.rewrite(new URL('/_not-found', request.url), handOver(request, shop))

/** So long a shop that is there is not asked for again. */
const KEPT = 60_000
/** Until when that is, for each shop that the API has named. No other name is ever in here: anybody can make up a million. */
const known = new Map<string, number>()
/** The questions without an answer yet: many visits at once ask one. Each is gone with its answer, or after three seconds. */
const asking = new Map<string, Promise<boolean>>()

function isThere(shop: string): boolean | Promise<boolean> {
  if (!SHOP_ADDRESS.test(shop)) return false
  if (Date.now() < (known.get(shop) ?? 0)) return true
  const answer = asking.get(shop) ?? ask(shop).finally(() => asking.delete(shop))
  asking.set(shop, answer)
  return answer
}

/**
 * Asks the API whether there is such a shop. Without an answer the visit goes on: a page that was kept is still shown then, and
 * any other one says by itself that it cannot be made.
 */
async function ask(shop: string) {
  const answer = await fetch(`${apiUrl}/api/shop/${shop}`, { signal: AbortSignal.timeout(3_000) }).catch(() => null)
  await answer?.body?.cancel()
  if (answer?.status === 404) {
    known.delete(shop)
    return false
  }
  // While the API is away, a shop that was there before does not wait for it at each visit.
  if (answer?.ok || known.has(shop)) known.set(shop, Date.now() + KEPT)
  return true
}

/** The address of a shop alone is the page that asks for the country. Whoever chose one in this shop before is led there. */
function start(request: NextRequest, shop: string) {
  const address = request.nextUrl.clone()
  const chosen = request.cookies.get('country')?.value
  if (!hasLocale(routing.locales, chosen)) {
    address.pathname = `/${shop}/start`
    return NextResponse.rewrite(address)
  }
  address.pathname = `/${shop}${placeOf(chosen).prefix}`
  return NextResponse.redirect(address)
}

/**
 * A click in the list of countries sends its choice here (`country-list.tsx`), and nothing else sets this cookie. The
 * server writes it: Safari deletes one that a script wrote after seven days without a visit, and no script has to read it.
 */
function keepChoice(request: NextRequest, shop: string) {
  const chosen = request.nextUrl.searchParams.get('country')
  const isOurs = request.headers.get('sec-fetch-site') === 'same-origin'
  if (!isOurs || !hasLocale(routing.locales, chosen)) return new NextResponse(null, { status: 400 })

  const answer = new NextResponse(null, { status: 204 })
  answer.cookies.set('country', chosen, {
    // The browser sends it to this shop alone.
    path: `/${shop}`,
    maxAge: 365 * 24 * 60 * 60,
    sameSite: 'lax',
    httpOnly: true,
    secure: request.nextUrl.protocol === 'https:',
  })
  return answer
}

// Next.js reads this before it runs anything, so it is written out. What passes `proxy` by could count its first word as a shop:
// so the parts are as narrow as the files that they are for. A test asks for made-up names of each.
export const config = {
  matcher: [
    // All but the files of Next.js and the pictures in a folder of a folder of `public/`.
    '/((?!_next/|(?:icons|sample)/[^/]+/[^/]+\\.(?:png|webp)$).*)',
    // Such a picture whose name was cut off in the middle of a letter.
    '/((?!_next/).*%.*)',
  ],
}
