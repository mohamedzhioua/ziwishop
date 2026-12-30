import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Order } from '../../src/modules/order/answers.js'
import { browser, type Asked, type Opened } from './browser.js'

/**
 * All that a buyer sends when they press "Order and pay". What a purchase asks for one day, such as an address, is added here:
 * every test that buys something gets it from this one place.
 */
export const purchaseOf = ({ key, seen }: Pick<Opened, 'key' | 'seen'>) => ({ key, seen, wayToPay: 'cash' })

/** The country in which these tests buy: the one that has a way to pay today. */
export const HERE = { country: 'tn' } as const satisfies Asked

/** Presses "Order and pay" in the browser with this cookie. */
export const press = (app: NestFastifyApplication, { cookie }: { cookie: string }, sent: object, asked: Asked = {}) => {
  const { country, language = 'en' } = { ...HERE, ...asked }
  return app.inject({
    method: 'POST',
    url: `/api/shop/orders?country=${country}&language=${language}`,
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
