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
  /** Those of this customer: an e-mail address in small letters, as the database writes them. */
  customer?: string
  /** Those whose buyer did not get an e-mail, while nobody has taken care of it. */
  mail?: 'given-up'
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
function askedFor(sql: Sql, { variantId, number, customer, mail }: Asked) {
  const holds = sql`cancelled_at IS NULL AND id IN (
    SELECT order_id FROM order_line WHERE variant_id = ${param(variantId ?? null, { codecId: 'pg/uuid@1' })})`
  const isIt = sql`number = ${param(number ?? null, { codecId: 'pg/text@1' })}`
  const isTheirs = sql`id IN (
    SELECT order_id FROM order_address WHERE lower(email) = ${param(customer ?? null, { codecId: 'pg/text@1' })})`
  const all = sql`true`
  const [variant, own, theirs, unread] = [
    variantId === undefined ? all : holds,
    number === undefined ? all : isIt,
    customer === undefined ? all : isTheirs,
    mail === undefined ? all : mailGivenUp(sql),
  ].map((part) => part.returns('pg/bool@1'))
  return sql`${variant!} AND ${own!} AND ${theirs!} AND ${unread!}`.returns('pg/bool@1')
}

/**
 * The e-mail of the purchase or of a note was given up, and nobody has called or written a note since that moment. A note
 * from before it is no sign that somebody knew. In a cancelled order nobody waits for the e-mail of the purchase, but that
 * of a note may be about the cancelling.
 */
const mailGivenUp = (sql: Sql) => sql`id IN (
    SELECT bought.id FROM order_history AS line JOIN "order" AS bought ON bought.id = line.order_id
    WHERE event = 'mail-given-up' AND cancelled_at IS NULL AND moment > coalesce(confirmed_at, '-infinity')
      AND NOT EXISTS (SELECT FROM order_note WHERE order_note.order_id = bought.id AND written_at > moment)
    UNION ALL
    SELECT bought.id FROM order_note_email JOIN order_note AS note ON note.id = note_id
      JOIN "order" AS bought ON bought.id = note.order_id
    WHERE given_up_at > coalesce(confirmed_at, '-infinity')
      AND NOT EXISTS (SELECT FROM order_note AS later WHERE later.order_id = bought.id AND later.written_at > given_up_at))`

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
