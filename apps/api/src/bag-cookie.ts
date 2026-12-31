import { createHash, randomBytes } from 'node:crypto'

const DAYS = 30
const DAY = 24 * 60 * 60_000

/** Whoever has not come with their cookie since then has it no more: what we keep of it by then is good for nothing. */
export const forgottenSince = (moment: Date) => new Date(moment.getTime() - DAYS * DAY)

/** 32 random bytes. Nobody can guess them, so whoever sends them has the bag. */
export const newCookie = () => randomBytes(32).toString('base64url')

const isHttps = (shopUrl: string) => shopUrl.startsWith('https:')

/**
 * The cookie of the bag, from the header with all cookies. Null: there is none, or nothing that `newCookie` could have made.
 * With https only the name counts that no sister address can set: such as `news.shop.example` for `shop.example`. It could
 * put its own bag under a buyer.
 */
export const cookieIn = (header = '', shopUrl: string): string | null => {
  const ours = isHttps(shopUrl) ? /(?:^|; ?)__Host-bag=([\w-]{43})(?:;|$)/ : /(?:^|; ?)bag=([\w-]{43})(?:;|$)/
  return ours.exec(header)?.[1] ?? null
}

/**
 * The header that gives a browser this cookie, for 30 days from now. No script reads it, and no page of another site sends it
 * with a change. Where buyers reach the shop with https, it never travels without: a browser takes the name `__Host-` only
 * with `Secure`, with the path `/` and without a domain.
 */
export const cookieHeader = (cookie: string, shopUrl: string): string => {
  const [name, path] = isHttps(shopUrl) ? ['__Host-bag', '/'] : ['bag', '/api/shop']
  const kept = `${name}=${cookie}; Max-Age=${DAYS * 24 * 60 * 60}; Path=${path}; HttpOnly; SameSite=Lax`
  return isHttps(shopUrl) ? `${kept}; Secure` : kept
}

/** All that the database keeps of a cookie. Nobody can make the cookie of it. The count of wrong tries takes it of a number. */
export const fingerprintOf = (cookie: string) => createHash('sha256').update(cookie).digest('hex')
