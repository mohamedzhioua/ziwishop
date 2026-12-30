import { Injectable } from '@nestjs/common'
import type { Transaction } from '../../database/database.js'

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

/** The only code that reads or writes the tables of the orders. */
@Injectable()
export class OrderRepository {
  /** The order of this key and this cookie, with its lines as they stood in the bag. Null: there is none for the two together. */
  async boughtWith(key: string, fingerprint: string, tx: Transaction) {
    return await tx.orm.public.Order.where({ key, fingerprint })
      .select('id', 'number', 'currency', 'delivery')
      .include('lines', (line) =>
        line.select('name', 'colour', 'size', 'pieces', 'price', 'discount').orderBy((line) => line.place.asc()),
      )
      .first()
  }

  /** Writes the order without its lines, and gives back its id: the pieces are promised to it before the rest is written. */
  async add(order: NewOrder, tx: Transaction): Promise<string> {
    const { id } = await tx.orm.public.Order.select('id').create(order)
    return id
  }

  /** Writes what belongs to a new order: its lines, and the first line of its history. */
  async addLines(orderId: string, lines: NewLine[], moment: Date, tx: Transaction): Promise<void> {
    await tx.orm.public.OrderHistory.createAll([{ orderId, event: 'ordered', moment }])
    await tx.orm.public.OrderLine.createAll(lines.map((line) => ({ orderId, ...line })))
  }
}
