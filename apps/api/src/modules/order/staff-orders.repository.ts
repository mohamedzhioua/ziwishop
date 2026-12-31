import { Injectable } from '@nestjs/common'
import { param } from '@prisma/orm-postgres/runtime'
import { Database, type Transaction } from '../../database/database.js'
import type { OrderState } from './order-state.js'
import type { CancelReason, OrderCounts, OrderEvent, OrderTab, PaymentState } from './staff-answers.js'

/** Which orders a list is about. */
export interface Asked {
  /** Those that still hold pieces of this variant. */
  variantId?: string
  /** The one with this number, as `cleanNumber` writes it. */
  number?: string
}

type Sql = Transaction['raw']['sql']

/** What `tabsOf` says of one order, as a question to the database. A test compares the two. */
const TABS = (sql: Sql) => ({
  all: sql`true`.returns('pg/bool@1'),
  'to-confirm': sql`cancelled_at IS NULL AND needs_call AND confirmed_at IS NULL`.returns('pg/bool@1'),
  'to-send': sql`cancelled_at IS NULL AND (confirmed_at IS NOT NULL OR payment_state = 'paid')`.returns('pg/bool@1'),
  cancelled: sql`cancelled_at IS NOT NULL`.returns('pg/bool@1'),
})

/** An order holds its pieces until it is cancelled. From plan 05 on also until they are sent. */
function askedFor(sql: Sql, { variantId, number }: Asked) {
  const holds = sql`cancelled_at IS NULL AND id IN (
    SELECT order_id FROM order_line WHERE variant_id = ${param(variantId ?? null, { codecId: 'pg/uuid@1' })})`
  const isIt = sql`number = ${param(number ?? null, { codecId: 'pg/text@1' })}`
  const [variant, own] = [variantId === undefined ? sql`true` : holds, number === undefined ? sql`true` : isIt].map(
    (part) => part.returns('pg/bool@1'),
  )
  return sql`${variant!} AND ${own!}`.returns('pg/bool@1')
}

const STATE = ['id', 'needsCall', 'paymentState', 'deliveryState', 'confirmedAt', 'cancelledAt'] as const

/** What staff see of the orders, and what they change. Beside `OrderRepository` the only code that touches their tables. */
@Injectable()
export class StaffOrdersRepository {
  constructor(private readonly database: Database) {}

  /** How many of these orders each tab has. */
  async counts(asked: Asked): Promise<OrderCounts> {
    const { client } = this.database
    const { sql } = client.raw
    const tabs = TABS(sql)
    const counts = sql`
      SELECT count(*)::int AS "all", count(*) FILTER (WHERE ${tabs['to-confirm']})::int AS "to-confirm",
        count(*) FILTER (WHERE ${tabs['to-send']})::int AS "to-send",
        count(*) FILTER (WHERE ${tabs.cancelled})::int AS cancelled
      FROM "order" WHERE ${askedFor(sql, asked)}`.returnsRow({
      all: 'pg/int4@1',
      'to-confirm': 'pg/int4@1',
      'to-send': 'pg/int4@1',
      cancelled: 'pg/int4@1',
    })
    const [row] = await client.query(counts.build())
    return row!
  }

  /** One page of a tab: the one that waits longest first where orders wait for a call, and the newest first elsewhere. */
  async page(tab: OrderTab, asked: Asked, before: number, size: number) {
    const { client } = this.database
    const { sql } = client.raw
    const where = sql`${TABS(sql)[tab]} AND ${askedFor(sql, asked)}`.returns('pg/bool@1')
    const [limit, offset] = [size, before].map((number) => param(number, { codecId: 'pg/int4@1' }))
    const ids =
      tab === 'to-confirm'
        ? sql`SELECT id FROM "order" WHERE ${where} ORDER BY ordered_at, id LIMIT ${limit!} OFFSET ${offset!}`
        : sql`SELECT id FROM "order" WHERE ${where} ORDER BY ordered_at DESC, id DESC LIMIT ${limit!} OFFSET ${offset!}`
    const sorted = (await client.query(ids.returnsRow({ id: 'pg/uuid@1' }).build())).map(({ id }) => id)
    if (sorted.length === 0) return []
    // Only now what belongs to them, and of the address no more than a name.
    const orders = await client.orm.public.Order.where((order) => order.id.in(sorted))
      .select(...STATE, 'number', 'country', 'currency', 'orderedAt', 'delivery')
      .include('lines', (line) => line.select('variantId', 'pieces', 'price', 'discount'))
      .include('address', (address) => address.select('name'))
      .all()
    return orders.toSorted((a, b) => sorted.indexOf(a.id) - sorted.indexOf(b.id))
  }

  /** All that staff see of one order. Null: none has this id. */
  async one(id: string) {
    return await this.database.client.orm.public.Order.where({ id })
      .select(
        ...STATE,
        'number',
        'country',
        'language',
        'currency',
        'orderedAt',
        'delivery',
        'cancelReason',
        'returnDays',
        'returnFee',
      )
      .include('lines', (line) =>
        line
          .select('staffName', 'staffColour', 'staffSize', 'pieces', 'price', 'discount')
          .orderBy((line) => line.place.asc()),
      )
      .include('address', (address) =>
        address.select('email', 'name', 'phone', 'addressLine1', 'addressLine2', 'postcode', 'town'),
      )
      .include('history', (line) => line.select('event', 'moment').orderBy((line) => line.id.desc()))
      .first()
  }

  /**
   * Takes an order, and says how it is now. Whoever changes the same one waits until this is kept, and then reads what was
   * written. Null: none has this id.
   */
  async take(id: string, tx: Transaction): Promise<OrderState | null> {
    return await tx.orm.public.Order.where({ id })
      .select(...STATE)
      .forUpdate()
      .first()
  }

  /** Changes an order that the caller has taken, and writes the line of its history. */
  async change(
    id: string,
    change: { confirmedAt: Date } | { cancelledAt: Date; cancelReason: CancelReason } | { paymentState: PaymentState },
    event: OrderEvent,
    moment: Date,
    tx: Transaction,
  ): Promise<void> {
    await tx.orm.public.Order.where({ id }).updateAndCount(change)
    await tx.orm.public.OrderHistory.createAll([{ orderId: id, event, moment }])
  }
}
