import { setTimeout as sleep } from 'node:timers/promises'
import { Injectable } from '@nestjs/common'
import { fingerprintOf } from '../../bag-cookie.js'
import type { Country } from '../../countries.js'
import { idHere } from '../../database/shop-pool.js'
import type { Language } from '../../languages.js'
import { TooManyTries } from '../../problem-details.js'
import { costsOf, returnRuleOf } from './costs.js'
import type { FollowedOrder } from './followed-order.js'
import { cleanNumber } from './number.js'
import { stateForBuyer } from './order-state.js'
import { OrderRepository, type OrderToFollow } from './order.repository.js'
import { WrongTries } from './wrong-tries.js'

/**
 * A wrong try gets its answer so long after it came, in milliseconds, or twice so long when the database is slow, and so on. An order
 * that is there takes a little longer to read than none, and nobody may measure that. It is far longer than either, and too short to
 * annoy whoever mistyped.
 */
const WRONG_TAKES = 300

/** For a buyer without an account: one order, for whoever knows its number and the e-mail address of the purchase. */
@Injectable()
export class FollowOrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly tries: WrongTries,
  ) {}

  /**
   * The order with this number and this e-mail address. Null: there is none with both, and nothing says which one is wrong. After
   * too many wrong tries for a number it throws `TooManyTries`, but not for the browser that bought it: that one proves itself with
   * its cookie for 30 days, so nobody who only knows the number can keep it out. Any other browser they can.
   */
  async follow(
    typed: { number: string; email: string },
    cookie: string | null,
    moment: Date,
  ): Promise<FollowedOrder | null> {
    const from = performance.now()
    // While the database is away nobody knows whether this shop is there, and nothing is counted for one that is not.
    await idHere()
    const number = cleanNumber(typed.number)
    const waitsUntil = this.tries.count(number, moment)
    let isWrong = false
    try {
      const order = await this.orders.followed(number)
      const isRight = order?.address != null && isSame(order.address.email, typed.email)
      const isOwn = cookie !== null && order?.fingerprint === fingerprintOf(cookie)
      if (isRight && (waitsUntil === null || isOwn)) return shown(order, order.address!.town)
      isWrong = true
    } finally {
      // Neither a right one nor a fault of ours is a wrong try.
      if (!isWrong && waitsUntil === null) this.tries.takeBack(number, moment)
    }
    await sleep(WRONG_TAKES - ((performance.now() - from) % WRONG_TAKES))
    if (waitsUntil !== null) throw new TooManyTries(waitsUntil)
    return null
  }
}

/** Capitals do not count: a phone begins an address with one. */
const isSame = (kept: string, typed: string) => kept.toLowerCase() === typed.toLowerCase()

/** Field by field, so that nothing else of an order gets out one day. */
const shown = (order: OrderToFollow, town: string): FollowedOrder => ({
  number: order.number,
  orderedAt: order.orderedAt,
  // Only a purchase writes these two, and it checks them.
  country: order.country as Country,
  language: order.language as Language,
  state: stateForBuyer(order),
  paymentState: order.paymentState,
  lines: order.lines.map(({ name, colour, size, pieces, price }) => ({
    name,
    colour,
    size,
    pieces,
    price: { amount: price, currency: order.currency },
  })),
  costs: costsOf(order),
  returnRule: returnRuleOf(order),
  town,
})
