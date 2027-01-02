import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Pool } from 'pg'
import { COUNTRIES, type Country, type WayToPay } from '../../src/countries.js'
import type { Order } from '../../src/modules/order/answers.js'
import { browser, type Asked, type Opened } from './browser.js'

/**
 * Who buys in these tests, and where to. Nobody is called so, no number begins with 00 in Tunisia, and `example.com` belongs to
 * nobody. It has all that any country asks for.
 */
export const BUYER = {
  email: 'amal@example.com',
  name: 'Amal Exemple',
  phone: '+216 00 000 000',
  addressLine1: '12 rue Exemple',
  addressLine2: 'Porte Exemple',
  postcode: '99999',
  town: 'Exempleville',
}

/**
 * All that a buyer sends when they press "Order and pay". What a purchase asks for one day is added here: every test that buys
 * something gets it from this one place.
 */
export const purchaseOf = ({ key, seen }: Pick<Opened, 'key' | 'seen'>) => ({ key, seen, wayToPay: 'cash', ...BUYER })

/** The country in which these tests buy: the one that has a way to pay today. */
export const HERE = { country: 'tn' } as const satisfies Asked

/** What a country asks for a delivery and a return, in its smallest coin. */
export interface Rule {
  delivery: number
  freeFrom: number | null
  returnDays: number
  returnFee: number
}

/** Where a test says nothing else, the delivery costs nothing: a sum is then that of the pieces. */
const PLAIN: Rule = { delivery: 0, freeFrom: 0, returnDays: 30, returnFee: 0 }

/**
 * As if staff had saved this for a country: without it, nobody can buy there. Every database of a test begins with one for the
 * country of `HERE` (`useDatabase`).
 */
export const giveRule = (pool: Pool, country: Country = HERE.country, rule: Partial<Rule> = {}) => {
  const { delivery, freeFrom, returnDays, returnFee } = { ...PLAIN, ...rule }
  return pool.query(
    `INSERT INTO country_rule (country, currency, delivery, free_from, return_days, return_fee)
     VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (shop_id, country) DO UPDATE SET version = country_rule.version + 1,
       delivery = excluded.delivery, free_from = excluded.free_from,
       return_days = excluded.return_days, return_fee = excluded.return_fee`,
    [country, COUNTRIES[country].currency, delivery, freeFrom, returnDays, returnFee],
  )
}

/** Runs `work` as if one could pay in cash in this country too. */
export async function payingIn<Result>(country: Country, work: () => Promise<Result>): Promise<Result> {
  const there: { waysToPay: readonly WayToPay[] } = COUNTRIES[country]
  const { waysToPay } = there
  there.waysToPay = ['cash']
  try {
    return await work()
  } finally {
    there.waysToPay = waysToPay
  }
}

/** Presses "Order and pay" in the browser with this cookie. */
export const press = (app: NestFastifyApplication, { cookie }: { cookie: string }, sent: object, asked: Asked = {}) => {
  const { country, language = 'en', shop = 'ziwi' } = { ...HERE, ...asked }
  return app.inject({
    method: 'POST',
    url: `/api/shop/${shop}/orders?country=${country}&language=${language}`,
    headers: cookie ? { cookie } : {},
    payload: sent,
  })
}

/** A buyer with these pieces in the bag, and with its checkout open. */
export async function atCheckout(app: NestFastifyApplication, pieces: [code: string, pieces: number][], asked?: Asked) {
  const here = { ...HERE, ...asked }
  const buyer = browser(app)
  for (const [code, number] of pieces) {
    const answer = await buyer.add(code, number, here)
    if (answer.statusCode !== 200) throw new Error(`it did not go into the bag: ${answer.body}`)
  }
  const opened = await buyer.opened(here)
  return { buyer, opened, press: () => press(app, buyer, purchaseOf(opened), here) }
}

/** The whole purchase of a new buyer: the bag, the checkout, the order. */
export async function buy(app: NestFastifyApplication, pieces: [code: string, pieces: number][], asked?: Asked) {
  const made = await atCheckout(app, pieces, asked)
  const answer = await made.press()
  if (answer.statusCode !== 200) throw new Error(`nothing was bought: ${answer.body}`)
  return { ...made, order: answer.json<Order>() }
}
