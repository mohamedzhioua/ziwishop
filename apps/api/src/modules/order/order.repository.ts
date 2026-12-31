import { Injectable } from '@nestjs/common'
import type { Country } from '../../countries.js'
import { Database, IN_THE_BACKGROUND, type Transaction } from '../../database/database.js'

export interface NewOrder {
  key: string
  fingerprint: string
  number: string
  country: string
  language: string
  currency: string
  needsCall: boolean
  delivery: number
  deliveryTax: number
  returnDays: number
  returnFee: number
  orderedAt: Date
}
export interface NewLine {
  variantId: string
  place: number
  name: string
  colour: string
  size: string
  staffName: string
  staffColour: string
  staffSize: string
  pieces: number
  price: number
  taxRate: number
  tax: number
}

/** Who bought, and where the parcel goes. The country is that of the order. */
export interface OrderAddress {
  email: string
  name: string
  phone: string | null
  addressLine1: string
  addressLine2: string | null
  postcode: string | null
  town: string
}

/** The only code that reads or writes the tables of the orders. */
@Injectable()
export class OrderRepository {
  constructor(private readonly database: Database) {}

  /**
   * The order of this key and this cookie, with its lines as they stood in the bag, and with its address: null when it has none.
   * Null: there is no order for the two together.
   */
  async boughtWith(key: string, fingerprint: string, tx: Transaction) {
    return await tx.orm.public.Order.where({ key, fingerprint })
      .select('id', 'number', 'currency', 'delivery')
      .include('lines', (line) =>
        line.select('name', 'colour', 'size', 'pieces', 'price', 'discount').orderBy((line) => line.place.asc()),
      )
      .include('address', (address) =>
        address.select('email', 'name', 'phone', 'addressLine1', 'addressLine2', 'postcode', 'town'),
      )
      .first()
  }

  /** The number of the newest order of this cookie in this country that was made after `since`. */
  async lastNumber(fingerprint: string, country: Country, since: Date): Promise<string | null> {
    const last = await this.database.client.orm.public.Order.where({ fingerprint, country })
      .where((order) => order.orderedAt.gt(since))
      .select('number')
      .orderBy((order) => order.orderedAt.desc())
      .first()
    return last?.number ?? null
  }

  /** The order with this number, as `cleanNumber` writes it, for whoever follows it. Null: none has it. */
  async followed(number: string) {
    return await readToFollow(number, this.database)
  }

  /**
   * Hands over an order for its e-mail, and holds its address until `work` is done: nobody else needs that row, so no staff wait
   * for a mail server. Whoever comes for the same one waits here, and then reads what `work` has written. Null: there is no such
   * order.
   */
  async holdingAddress(orderId: string, work: (order: OrderForEmail | null) => Promise<void>): Promise<void> {
    await this.database.holding(async (tx) => {
      await tx.orm.public.OrderAddress.where({ orderId }).select('id').forUpdate().first()
      // A statement of its own: it sees what whoever held the address before has written.
      return await readForEmail(orderId, tx)
    }, work)
  }

  /** Writes what became of the e-mail of an order. */
  async addEmailEvent(orderId: string, event: 'mail-sent' | 'mail-given-up', moment: Date): Promise<void> {
    await this.database.save('', async (tx) => {
      await tx.orm.public.OrderHistory.createAll([{ orderId, event, moment }])
    })
  }

  /** The orders that were made until then lose their fingerprint. */
  async emptyFingerprints(until: Date): Promise<void> {
    await this.database.save(
      '',
      (tx) =>
        tx.orm.public.Order.where((order) => order.orderedAt.lte(until))
          .where((order) => order.fingerprint.isNotNull())
          .updateAndCount({ fingerprint: null }),
      'ReadCommitted',
      IN_THE_BACKGROUND,
    )
  }

  /** Writes the order without its lines, and gives back its id: the pieces are promised to it before the rest is written. */
  async add(order: NewOrder, tx: Transaction): Promise<string> {
    const { id } = await tx.orm.public.Order.select('id').create(order)
    return id
  }

  /** Writes what belongs to a new order: its lines, its address, and the first line of its history. */
  async addRest(
    orderId: string,
    lines: NewLine[],
    address: OrderAddress,
    moment: Date,
    tx: Transaction,
  ): Promise<void> {
    await tx.orm.public.OrderHistory.createAll([{ orderId, event: 'ordered', moment }])
    await tx.orm.public.OrderLine.createAll(lines.map((line) => ({ orderId, ...line })))
    await tx.orm.public.OrderAddress.createAll([{ orderId, ...address }])
  }
}

/** What follows an order: what its buyer reads, and what a try is judged by. Of its address no more than that. */
const readToFollow = (number: string, { client }: Database) =>
  client.orm.public.Order.where({ number })
    .select(
      'number',
      'country',
      'language',
      'currency',
      'fingerprint',
      'needsCall',
      'paymentState',
      'orderedAt',
      'confirmedAt',
      'cancelledAt',
      'delivery',
      'returnDays',
      'returnFee',
    )
    .include('lines', (line) =>
      line.select('name', 'colour', 'size', 'pieces', 'price', 'discount').orderBy((line) => line.place.asc()),
    )
    .include('address', (address) => address.select('email', 'town'))
    .first()
export type OrderToFollow = NonNullable<Awaited<ReturnType<typeof readToFollow>>>

/** What the e-mail of an order needs. */
const readForEmail = (id: string, tx: Transaction) =>
  tx.orm.public.Order.where({ id })
    .select(
      'number',
      'country',
      'language',
      'currency',
      'needsCall',
      'confirmedAt',
      'cancelledAt',
      'delivery',
      'returnDays',
      'returnFee',
    )
    .include('lines', (line) =>
      line.select('name', 'colour', 'size', 'pieces', 'price', 'discount').orderBy((line) => line.place.asc()),
    )
    .include('address', (address) =>
      address.select('email', 'name', 'phone', 'addressLine1', 'addressLine2', 'postcode', 'town'),
    )
    .include('history', (line) => line.select('event'))
    .first()
export type OrderForEmail = NonNullable<Awaited<ReturnType<typeof readForEmail>>>
