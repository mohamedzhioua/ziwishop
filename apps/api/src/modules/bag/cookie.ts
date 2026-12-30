import { createHash, randomBytes } from 'node:crypto'

const DAYS = 30

/** 32 random bytes. Nobody can guess them, so whoever sends them has the bag. */
export const newCookie = () => randomBytes(32).toString('base64url')

/** The cookie of the bag, from the header with all cookies. Null: there is none, or nothing that `newCookie` could have made. */
export const cookieIn = (header = ''): string | null => /(?:^|; ?)bag=([\w-]{43})(?:;|$)/.exec(header)?.[1] ?? null

/**
 * The header that gives a browser this cookie, for 30 days from now. No script reads it, and no page of another site sends it
 * with a change. Where buyers reach the shop with https, it never travels without.
 */
export const cookieHeader = (cookie: string, shopUrl: string): string => {
  const kept = `bag=${cookie}; Max-Age=${DAYS * 24 * 60 * 60}; Path=/api/shop; HttpOnly; SameSite=Lax`
  return shopUrl.startsWith('https:') ? `${kept}; Secure` : kept
}

/** All that the database keeps of a cookie. Nobody can make the cookie of it. */
export const fingerprintOf = (cookie: string) => createHash('sha256').update(cookie).digest('hex')
