import { Injectable } from '@nestjs/common'
import { fingerprintOf, forgottenSince } from '../../bag-cookie.js'
import { COUNTRIES, type Country } from '../../countries.js'
import type { Transaction } from '../../database/database.js'
import type { Language } from '../../languages.js'
import { AlreadyOrdered, Refusal } from '../../problem-details.js'
import { BagService, inTheWay } from '../bag/bag.service.js'
import { StockService } from '../stock/stock.service.js'
import type { Order } from './answers.js'
import { newNumber } from './number.js'
import { OrderRepository, type OrderAddress } from './order.repository.js'
import { taxIn } from './tax.js'

/** What a buyer sends to buy a bag, and where. */
export interface Purchase {
  /** The id of the bag. It counts only together with the cookie. */
  key: string
  cookie: string
  /** The mark of what the buyer saw. */
  seen: string
  country: Country
  language: Language
  address: OrderAddress
}

const DAY = 24 * 60 * 60_000

/** No bag and no order has this key together with this cookie. It is told the same whether somebody else has it or nobody. */
export class UnknownKey extends Refusal {
  constructor() {
    super([{ field: '/key', code: 'unknown' }])
  }
}

@Injectable()
export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly bags: BagService,
    private readonly stock: StockService,
  ) {}

  /**
   * Makes the order of a bag, or finds the one that was made of it before: a bag is bought once. The steps, and why they come
   * in this order: docs/architecture/bag-and-order.md, part 1. `needsCall` says that somebody has to confirm it by phone.
   * It works in the transaction of the caller, who writes the payment of a new order in it. When this throws, or the caller
   * does, nothing of it is kept. The order that is there already is no answer to another address: whoever sent that one would
   * think that it counts.
   */
  async place(
    { key, cookie, seen, country, language, address }: Purchase,
    needsCall: boolean,
    moment: Date,
    tx: Transaction,
  ): Promise<{ id: string; isNew: boolean; order: Order }> {
    const fingerprint = fingerprintOf(cookie)
    const bag = await this.bags.takeToBuy({ key, cookie, country, language }, moment, tx)
    if (bag === null) {
      // It was bought, perhaps by a first click that this one has just waited for.
      const bought = await this.orders.boughtWith(key, fingerprint, tx)
      if (bought === null) throw new UnknownKey()
      if (!isSame(bought.address, address)) throw new AlreadyOrdered(bought.number)
      return { id: bought.id, isNew: false, order: shown(bought) }
    }
    // Also when the bag is empty by now: nobody has seen a checkout of nothing.
    if (bag.lines.length === 0 || bag.seen !== seen) throw new Refusal([{ field: '/seen', code: 'changed' }])

    const { currency, taxRate } = COUNTRIES[country]
    const delivery = bag.delivery.amount
    const ofCountry = {
      delivery,
      deliveryTax: taxIn(delivery, taxRate),
      returnDays: bag.returnDays,
      returnFee: bag.returnFee.amount,
    }
    const number = newNumber()
    const order = { key, fingerprint, number, country, language, currency, needsCall, ...ofCountry, orderedAt: moment }
    const id = await this.orders.add(order, tx)

    const wrong = inTheWay(bag.lines, bag.lines, await this.stock.handOver(key, id, bag.lines, tx))
    if (wrong.length > 0) throw new Refusal(wrong)
    const lines = bag.lines.map(({ variantId, pieces, name, colour, size, forStaff, price }, place) => {
      const { name: staffName, colour: staffColour, size: staffSize } = forStaff
      const names = { name, colour, size, staffName, staffColour, staffSize }
      return {
        variantId,
        place,
        ...names,
        pieces,
        price: price.amount,
        taxRate,
        tax: taxIn(pieces * price.amount, taxRate),
      }
    })
    await this.orders.addRest(id, lines, address, moment, tx)
    await this.bags.takeAway(key, tx)
    return {
      id,
      isNew: true,
      order: shown({ number, currency, delivery, lines: lines.map((line) => ({ ...line, discount: 0 })) }),
    }
  }

  /**
   * The number of the last order of this browser in this country, for one day. The one thing that the cookie finds without a key:
   * so it is the number alone. Null: there is none.
   */
  async lastNumber(cookie: string, country: Country, moment: Date): Promise<string | null> {
    return await this.orders.lastNumber(fingerprintOf(cookie), country, new Date(moment.getTime() - DAY))
  }

  /** Empties the fingerprint of each order that is 30 days old: from then on, nothing in it says which browser it came from. */
  async forgetBrowsers(moment: Date): Promise<void> {
    await this.orders.emptyFingerprints(forgottenSince(moment))
  }
}

/** An order from before there were addresses, or one whose address was erased, has none: no other one is the same. */
const isSame = (kept: OrderAddress | null, sent: OrderAddress) =>
  kept !== null && (Object.keys(sent) as (keyof OrderAddress)[]).every((field) => kept[field] === sent[field])

interface Kept {
  number: string
  currency: string
  delivery: number
  lines: { name: string; colour: string; size: string; pieces: number; price: number; discount: number }[]
}

/** An order as its buyer reads it, from its own copy alone. */
function shown({ number, currency, delivery, lines }: Kept): Order {
  return {
    number,
    lines: lines.map(({ name, colour, size, pieces, price }) => ({
      name,
      colour,
      size,
      pieces,
      price: { amount: price, currency },
    })),
    total: {
      amount: lines.reduce((sum, { pieces, price, discount }) => sum + pieces * price - discount, delivery),
      currency,
    },
  }
}
