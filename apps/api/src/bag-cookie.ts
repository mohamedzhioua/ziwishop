import { createHash, randomBytes } from 'node:crypto'
import { shopHere } from './database/shop-pool.js'

const DAYS = 30
const DAY = 24 * 60 * 60_000

/** Whoever has not come with their cookie since then has it no more: what we keep of it by then is good for nothing. */
export const forgottenSince = (moment: Date) => new Date(moment.getTime() - DAYS * DAY)

/** 32 random bytes. Nobody can guess them, so whoever sends them has the bag. */
export const newCookie = () => randomBytes(32).toString('base64url')

const isHttps = (shopUrl: string) => shopUrl.startsWith('https:')

/**
 * All shops stand under one address, so a browser sends the cookies of all of them with each question. The name says whose each
 * is, because a name with `__Host-` demands the path `/`.
 */
const nameFor = (shopUrl: string) => `${isHttps(shopUrl) ? '__Host-' : ''}bag-${shopHere().address}`

/**
 * The cookie of the bag in this shop, from the header with all cookies. Null: there is none, or nothing that `newCookie` could
 * have made. With https only the name counts that no sister address can set: such as `news.shop.example` for `shop.example`. It
 * could put its own bag under a buyer.
 */
export const cookieIn = (header = '', shopUrl: string): string | null =>
  new RegExp(`(?:^|; ?)${nameFor(shopUrl)}=([\\w-]{43})(?:;|$)`).exec(header)?.[1] ?? null

/**
 * The header that gives a browser this cookie, for 30 days from now. No script reads it, and no page of another site sends it
 * with a change. Where buyers reach the shop with https, it never travels without: a browser takes the name `__Host-` only
 * with `Secure`, with the path `/` and without a domain.
 */
export const cookieHeader = (cookie: string, shopUrl: string): string => {
  const path = isHttps(shopUrl) ? '/' : '/api/shop'
  const kept = `${nameFor(shopUrl)}=${cookie}; Max-Age=${DAYS * 24 * 60 * 60}; Path=${path}; HttpOnly; SameSite=Lax`
  return isHttps(shopUrl) ? `${kept}; Secure` : kept
}

/** All that the database keeps of a cookie. Nobody can make the cookie of it. The count of wrong tries takes it of a number. */
export const fingerprintOf = (cookie: string) => createHash('sha256').update(cookie).digest('hex')
